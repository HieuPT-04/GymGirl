package com.gymgirl.backend.schedule.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.assessment.repository.FinalAssessmentRepository;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.entity.SessionLedger;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.model.SessionLedgerStatus;
import com.gymgirl.backend.booking.service.BookingExpirationService;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.booking.repository.SessionLedgerRepository;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.notification.service.UserNotificationService;
import com.gymgirl.backend.schedule.dto.response.ClassClosureResponse;
import com.gymgirl.backend.schedule.entity.ClassCloseRequest;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import com.gymgirl.backend.schedule.repository.ClassCloseRequestRepository;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ClassClosureService {

    private final ClassSessionRepository classSessionRepository;
    private final ClassCloseRequestRepository closeRequestRepository;
    private final BookingRepository bookingRepository;
    private final BookingExpirationService bookingExpirationService;
    private final SessionLedgerRepository sessionLedgerRepository;
    private final FinalAssessmentRepository finalAssessmentRepository;
    private final CustomerPackageRepository customerPackageRepository;
    private final CoachRepository coachRepository;
    private final CustomerRepository customerRepository;
    private final UserNotificationService notificationService;
    private final AccessControlService accessControlService;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public ClassClosureResponse close(
            UUID actorId,
            UUID classSessionId,
            String idempotencyKey
    ) {
        accessControlService.requireRole(actorId, RoleCode.PT);
        Coach coach = coachRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        ClassSession session = lockedSession(classSessionId);
        if (!coach.getId().equals(session.getCoachId())) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }

        String normalizedKey = idempotencyKey.trim();
        ClassCloseRequest existing =
                closeRequestRepository.findByClassSessionId(classSessionId)
                        .orElse(null);
        if (existing != null) {
            if (!existing.getIdempotencyKey().equals(normalizedKey)) {
                throw new AppException(ErrorCode.CLASS_SESSION_ALREADY_CLOSED);
            }
            return response(session, existing);
        }
        if (session.getStatus() != ClassSessionStatus.PUBLISHED
                && session.getStatus() != ClassSessionStatus.IN_PROGRESS) {
            throw new AppException(ErrorCode.CLASS_SESSION_CLOSE_NOT_ALLOWED);
        }
        bookingExpirationService.expireDueBookings();
        if (bookingRepository.existsByScheduleWeekIdAndStartsAtAndPlanCodeAndPlanCapacityAndStatusAndClassSessionIdIsNull(
                session.getScheduleWeekId(),
                session.getStartsAt(),
                session.getPlanCode(),
                session.getCapacity(),
                BookingStatus.REGISTERED
        )) {
            throw new AppException(
                    ErrorCode.CLASS_SESSION_HAS_UNPROCESSED_BOOKINGS
            );
        }

        List<Booking> bookings =
                bookingRepository.findAllByClassSessionIdOrderByCreatedAtAsc(
                        classSessionId
                );
        if (bookings.stream().anyMatch(
                booking -> booking.getStatus() == BookingStatus.ASSIGNED
        )) {
            throw new AppException(
                    ErrorCode.CLASS_SESSION_HAS_UNPROCESSED_BOOKINGS
            );
        }

        Instant now = clock.instant();
        int completedCount = 0;
        int noShowCount = 0;
        for (Booking booking : bookings) {
            if (booking.getStatus() == BookingStatus.CHECKED_IN) {
                completeBooking(booking, session, now);
                completedCount++;
            } else if (booking.getStatus() == BookingStatus.NO_SHOW) {
                noShowCount++;
            }
        }
        ClassClosureResponse before = new ClassClosureResponse(
                session.getId(),
                session.getStatus(),
                0,
                noShowCount
        );
        session.close(now);
        ClassCloseRequest request = closeRequestRepository.save(
                new ClassCloseRequest(
                        UUID.randomUUID(),
                        classSessionId,
                        normalizedKey,
                        completedCount,
                        noShowCount,
                        now
                )
        );
        ClassClosureResponse after = response(session, request);
        audit(actorId, session, "CLASS_SESSION_CLOSED", before, after, null);
        return after;
    }

    @Transactional
    public ClassClosureResponse reopen(
            UUID actorId,
            UUID classSessionId,
            String reason
    ) {
        ClassSession session = lockedSession(classSessionId);
        accessControlService.requireAdminBranchAccess(
                actorId,
                session.getBranchId()
        );
        if (session.getStatus() != ClassSessionStatus.CLOSED) {
            throw new AppException(ErrorCode.CLASS_SESSION_REOPEN_NOT_ALLOWED);
        }
        ClassCloseRequest closeRequest =
                closeRequestRepository.findByClassSessionId(classSessionId)
                        .orElseThrow(() -> new AppException(
                                ErrorCode.CLASS_CLOSURE_RECORD_NOT_FOUND
                        ));
        ClassClosureResponse before = response(session, closeRequest);
        Instant now = clock.instant();
        List<SessionLedger> ledgers =
                sessionLedgerRepository
                        .findAllByClassSessionIdAndStatusOrderByAppliedAtAsc(
                                classSessionId,
                                SessionLedgerStatus.APPLIED
                        );
        if (ledgers.stream().anyMatch(ledger ->
                finalAssessmentRepository.existsByCustomerPackageId(
                        ledger.getCustomerPackageId()
                ))) {
            throw new AppException(
                    ErrorCode.CLASS_SESSION_ASSESSMENT_ALREADY_CREATED
            );
        }
        for (SessionLedger ledger : ledgers) {
            Booking booking = bookingRepository
                    .findByIdForUpdate(ledger.getBookingId())
                    .orElseThrow(() -> new AppException(
                            ErrorCode.BOOKING_NOT_FOUND
                    ));
            CustomerPackage customerPackage = customerPackageRepository
                    .findByIdForUpdate(ledger.getCustomerPackageId())
                    .orElseThrow(() -> new AppException(
                            ErrorCode.CUSTOMER_PACKAGE_NOT_FOUND
                    ));
            booking.reopen(now);
            customerPackage.rollbackCompletedSession(now);
            ledger.reverse(now);
        }
        session.reopen(now);
        closeRequestRepository.delete(closeRequest);
        ClassClosureResponse after = new ClassClosureResponse(
                session.getId(),
                session.getStatus(),
                0,
                closeRequest.getNoShowCount()
        );
        audit(
                actorId,
                session,
                "CLASS_SESSION_REOPENED",
                before,
                after,
                reason.trim()
        );
        return after;
    }

    private void completeBooking(
            Booking booking,
            ClassSession session,
            Instant now
    ) {
        CustomerPackage customerPackage = customerPackageRepository
                .findByIdForUpdate(booking.getCustomerPackageId())
                .orElseThrow(() -> new AppException(
                        ErrorCode.CUSTOMER_PACKAGE_NOT_FOUND
                ));
        SessionLedger ledger = sessionLedgerRepository
                .findByBookingId(booking.getId())
                .orElse(null);
        if (ledger == null) {
            sessionLedgerRepository.save(new SessionLedger(
                    UUID.randomUUID(),
                    session.getId(),
                    booking.getId(),
                    customerPackage.getId(),
                    now
            ));
        } else if (ledger.getStatus() == SessionLedgerStatus.REVERSED) {
            ledger.apply(now);
        } else {
            throw new AppException(
                    ErrorCode.BOOKING_PROGRESS_ALREADY_RECORDED
            );
        }
        booking.complete(now);
        customerPackage.completeSession(now);
        customerRepository.findUserAccountIdByCustomerId(booking.getCustomerId())
                .ifPresent(userAccountId -> notificationService.createIfAbsent(
                        userAccountId,
                        booking.getBranchId(),
                        "BOOKING_COMPLETED",
                        "Buổi tập đã hoàn thành",
                        "Buổi tập của bạn đã hoàn thành.",
                        "BOOKING",
                        booking.getId().toString()
                ));
    }

    private ClassSession lockedSession(UUID classSessionId) {
        return classSessionRepository.findByIdForUpdate(classSessionId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CLASS_SESSION_NOT_FOUND
                ));
    }

    private ClassClosureResponse response(
            ClassSession session,
            ClassCloseRequest request
    ) {
        return new ClassClosureResponse(
                session.getId(),
                session.getStatus(),
                request.getCompletedCount(),
                request.getNoShowCount()
        );
    }

    private void audit(
            UUID actorId,
            ClassSession session,
            String action,
            ClassClosureResponse before,
            ClassClosureResponse after,
            String reason
    ) {
        auditLogService.append(new AuditEvent(
                actorId,
                session.getBranchId(),
                action,
                "ClassSession",
                session.getId().toString(),
                objectMapper.valueToTree(before),
                objectMapper.valueToTree(after),
                reason
        ));
    }
}
