package com.gymgirl.backend.booking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.booking.dto.request.CreateBookingRequest;
import com.gymgirl.backend.booking.dto.request.RescheduleBookingRequest;
import com.gymgirl.backend.booking.dto.response.BookingResponse;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.entity.BookingCreateRequest;
import com.gymgirl.backend.booking.entity.BookingRescheduleRequest;
import com.gymgirl.backend.booking.mapper.BookingMapper;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.booking.repository.BookingCreateRequestRepository;
import com.gymgirl.backend.booking.repository.BookingRescheduleRequestRepository;
import com.gymgirl.backend.branch.entity.BranchOperationSettings;
import com.gymgirl.backend.branch.repository.BranchOperationSettingsRepository;
import com.gymgirl.backend.config.properties.BookingProperties;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import com.gymgirl.backend.notification.service.UserNotificationService;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.service.ScheduleWeekLifecycle;
import com.gymgirl.backend.schedule.service.ScheduleWeekService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.time.ZonedDateTime;
import java.time.temporal.ChronoUnit;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BookingService {

    private static final EnumSet<BookingStatus> ACTIVE_BOOKING_STATUSES =
            EnumSet.of(
                    BookingStatus.REGISTERED,
                    BookingStatus.ASSIGNED,
                    BookingStatus.CHECKED_IN,
                    BookingStatus.COMPLETED
            );

    private final BookingRepository bookingRepository;
    private final BookingCreateRequestRepository createRequestRepository;
    private final BookingRescheduleRequestRepository rescheduleRequestRepository;
    private final CustomerRepository customerRepository;
    private final CustomerPackageRepository customerPackageRepository;
    private final ClassSessionRepository classSessionRepository;
    private final CoachRepository coachRepository;
    private final ScheduleWeekService scheduleWeekService;
    private final AccessControlService accessControlService;
    private final BookingMapper bookingMapper;
    private final BookingProperties bookingProperties;
    private final BranchOperationSettingsRepository operationSettingsRepository;
    private final AuditLogService auditLogService;
    private final UserNotificationService notificationService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public BookingResponse create(UUID actorId, CreateBookingRequest request) {
        return create(actorId, "internal-" + UUID.randomUUID(), request);
    }

    @Transactional
    public BookingResponse create(
            UUID actorId,
            String idempotencyKey,
            CreateBookingRequest request
    ) {
        accessControlService.requireRole(actorId, RoleCode.USER);
        Customer customer = customerRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        CustomerPackage customerPackage = customerPackageRepository
                .findCurrentForUpdate(customer.getId(), CustomerPackageStatus.ACTIVE)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CUSTOMER_ACTIVE_PACKAGE_NOT_FOUND
                ));
        String normalizedKey = idempotencyKey.trim();
        BookingCreateRequest existing = createRequestRepository
                .findByCustomerIdAndIdempotencyKey(customer.getId(), normalizedKey)
                .orElse(null);
        if (existing != null) {
            if (!existing.getTargetStartsAt().equals(request.startsAt())) {
                throw new AppException(ErrorCode.BOOKING_CREATE_IDEMPOTENCY_CONFLICT);
            }
            return toResponse(
                    bookingRepository.findById(existing.getBookingId())
                            .orElseThrow(() -> new AppException(ErrorCode.BOOKING_NOT_FOUND))
            );
        }
        if (customerPackage.getRemainingSessions() <= 0) {
            throw new AppException(
                    ErrorCode.CUSTOMER_PACKAGE_SESSIONS_EXHAUSTED
            );
        }

        Instant now = clock.instant();
        validateSlot(customerPackage.getBranchId(), request.startsAt(), now);
        var localDate = request.startsAt()
                .atZone(ScheduleWeekLifecycle.BUSINESS_ZONE)
                .toLocalDate();
        Instant dayStartsAt = localDate
                .atStartOfDay(ScheduleWeekLifecycle.BUSINESS_ZONE)
                .toInstant();
        if (bookingRepository
                .existsByCustomerIdAndStatusInAndStartsAtGreaterThanEqualAndStartsAtLessThan(
                        customer.getId(),
                        ACTIVE_BOOKING_STATUSES,
                        dayStartsAt,
                        dayStartsAt.plus(1, ChronoUnit.DAYS)
                )) {
            throw new AppException(ErrorCode.BOOKING_ALREADY_EXISTS_FOR_DAY);
        }

        ScheduleWeek scheduleWeek = scheduleWeekService.resolveWeek(
                customerPackage.getBranchId(),
                localDate.with(java.time.DayOfWeek.MONDAY),
                now
        );
        if (scheduleWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN
                && scheduleWeek.getStatus() != ScheduleWeekStatus.PUBLISHED
                && scheduleWeek.getStatus() != ScheduleWeekStatus.IN_PROGRESS) {
            throw new AppException(ErrorCode.BOOKING_WEEK_NOT_OPEN);
        }

        Booking booking = new Booking(
                UUID.randomUUID(),
                scheduleWeek,
                customerPackage,
                request.startsAt(),
                now
        );
        if (scheduleWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN) {
            assignPublishedSlotIfAvailable(booking, customerPackage);
        }
        bookingRepository.save(booking);
        createRequestRepository.save(new BookingCreateRequest(
                UUID.randomUUID(),
                customer.getId(),
                booking.getId(),
                normalizedKey,
                request.startsAt(),
                now
        ));
        BookingResponse response = toResponse(booking);
        auditLogService.append(new AuditEvent(
                actorId,
                customerPackage.getBranchId(),
                "BOOKING_REGISTERED",
                "Booking",
                booking.getId().toString(),
                null,
                objectMapper.valueToTree(response),
                null
        ));
        notifyCustomer(
                customer,
                booking.getBranchId(),
                "BOOKING_CREATED",
                "Lịch tập đã được tạo",
                "Lịch tập của bạn đã được tạo.",
                "BOOKING",
                booking.getId().toString()
        );
        notifyAssignedCoachIfAny(
                booking,
                "BOOKING_CREATED",
                "Có lịch tập mới",
                "Khách hàng vừa đăng ký lịch tập."
        );
        return response;
    }

    @Transactional
    public BookingResponse cancel(UUID actorId, UUID bookingId) {
        accessControlService.requireRole(actorId, RoleCode.USER);
        Customer customer = customerRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new AppException(ErrorCode.BOOKING_NOT_FOUND));
        if (!booking.getCustomerId().equals(customer.getId())) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
        if (booking.getStatus() != BookingStatus.REGISTERED
                && booking.getStatus() != BookingStatus.ASSIGNED) {
            throw new AppException(ErrorCode.BOOKING_CANCELLATION_NOT_ALLOWED);
        }
        Instant now = clock.instant();
        if (booking.getStartsAt().isBefore(
                now.plus(bookingProperties.lockMinutes(), ChronoUnit.MINUTES)
        )) {
            throw new AppException(ErrorCode.BOOKING_CANCELLATION_LOCKED);
        }
        BookingResponse before = toResponse(booking);
        booking.cancel(now);
        BookingResponse response = toResponse(booking);
        auditLogService.append(new AuditEvent(
                actorId,
                booking.getBranchId(),
                "BOOKING_CANCELLED",
                "Booking",
                booking.getId().toString(),
                objectMapper.valueToTree(before),
                objectMapper.valueToTree(response),
                null
        ));
        notifyCustomer(
                customer,
                booking.getBranchId(),
                "BOOKING_CANCELLED",
                "Đã hủy lịch tập",
                "Bạn đã hủy lịch tập.",
                "BOOKING",
                booking.getId().toString()
        );
        notifyAssignedCoachIfAny(
                booking,
                "BOOKING_CANCELLED",
                "Lịch tập đã bị hủy",
                "Khách hàng đã hủy lịch tập."
        );
        return response;
    }

    @Transactional
    public BookingResponse reschedule(
            UUID actorId,
            UUID bookingId,
            String idempotencyKey,
            RescheduleBookingRequest request
    ) {
        accessControlService.requireRole(actorId, RoleCode.USER);
        Customer customer = customerRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        Booking original = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new AppException(ErrorCode.BOOKING_NOT_FOUND));
        if (!original.getCustomerId().equals(customer.getId())) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }

        String normalizedKey = idempotencyKey.trim();
        BookingRescheduleRequest existing = rescheduleRequestRepository
                .findByOriginalBookingIdAndIdempotencyKey(
                        bookingId,
                        normalizedKey
                )
                .orElse(null);
        if (existing != null) {
            if (!existing.getTargetStartsAt().equals(request.startsAt())) {
                throw new AppException(ErrorCode.BOOKING_IDEMPOTENCY_CONFLICT);
            }
            return toResponse(
                    bookingRepository.findById(existing.getResultBookingId())
                            .orElseThrow(() -> new AppException(
                                    ErrorCode.BOOKING_NOT_FOUND
                            ))
            );
        }

        if (original.getStatus() != BookingStatus.REGISTERED
                && original.getStatus() != BookingStatus.ASSIGNED) {
            throw new AppException(ErrorCode.BOOKING_RESCHEDULE_NOT_ALLOWED);
        }
        Instant now = clock.instant();
        if (original.getStartsAt().isBefore(
                now.plus(bookingProperties.lockMinutes(), ChronoUnit.MINUTES)
        )) {
            throw new AppException(ErrorCode.BOOKING_RESCHEDULE_LOCKED);
        }
        if (original.getStartsAt().equals(request.startsAt())) {
            throw new AppException(ErrorCode.BOOKING_RESCHEDULE_SAME_SLOT);
        }

        CustomerPackage customerPackage = customerPackageRepository
                .findCurrentForUpdate(
                        customer.getId(),
                        CustomerPackageStatus.ACTIVE
                )
                .filter(value -> value.getId().equals(
                        original.getCustomerPackageId()
                ))
                .orElseThrow(() -> new AppException(
                        ErrorCode.CUSTOMER_PACKAGE_INACTIVE
                ));
        validateSlot(customerPackage.getBranchId(), request.startsAt(), now);
        var targetDate = request.startsAt()
                .atZone(ScheduleWeekLifecycle.BUSINESS_ZONE)
                .toLocalDate();
        Instant targetDayStart = targetDate
                .atStartOfDay(ScheduleWeekLifecycle.BUSINESS_ZONE)
                .toInstant();
        if (bookingRepository
                .existsByCustomerIdAndIdNotAndStatusInAndStartsAtGreaterThanEqualAndStartsAtLessThan(
                        customer.getId(),
                        original.getId(),
                        ACTIVE_BOOKING_STATUSES,
                        targetDayStart,
                        targetDayStart.plus(1, ChronoUnit.DAYS)
                )) {
            throw new AppException(ErrorCode.BOOKING_ALREADY_EXISTS_FOR_DAY);
        }

        ScheduleWeek targetWeek = scheduleWeekService.resolveWeek(
                customerPackage.getBranchId(),
                targetDate.with(java.time.DayOfWeek.MONDAY),
                now
        );
        if (targetWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN
                && targetWeek.getStatus() != ScheduleWeekStatus.PUBLISHED
                && targetWeek.getStatus() != ScheduleWeekStatus.IN_PROGRESS) {
            throw new AppException(ErrorCode.BOOKING_TARGET_WEEK_NOT_OPEN);
        }

        Booking replacement = new Booking(
                UUID.randomUUID(),
                targetWeek,
                customerPackage,
                request.startsAt(),
                now
        );
        if (targetWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN) {
            assignPublishedSlotIfAvailable(replacement, customerPackage);
        }
        bookingRepository.save(replacement);
        BookingResponse before = toResponse(original);
        original.cancel(now);
        rescheduleRequestRepository.save(new BookingRescheduleRequest(
                UUID.randomUUID(),
                original.getId(),
                replacement.getId(),
                normalizedKey,
                request.startsAt(),
                now
        ));

        BookingResponse response = toResponse(replacement);
        auditLogService.append(new AuditEvent(
                actorId,
                original.getBranchId(),
                "BOOKING_RESCHEDULED",
                "Booking",
                original.getId().toString(),
                objectMapper.valueToTree(before),
                objectMapper.valueToTree(response),
                null
        ));
        notifyCustomer(
                customer,
                replacement.getBranchId(),
                "BOOKING_UPDATED",
                "Lịch tập đã được thay đổi",
                "Lịch tập của bạn đã được thay đổi.",
                "BOOKING",
                replacement.getId().toString()
        );
        notifyAssignedCoachIfAny(
                original,
                "BOOKING_CANCELLED",
                "Lịch tập đã bị hủy",
                "Khách hàng đã đổi sang lịch tập khác."
        );
        notifyAssignedCoachIfAny(
                replacement,
                "BOOKING_CREATED",
                "Có lịch tập mới",
                "Khách hàng vừa đăng ký lịch tập."
        );
        return response;
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> listMine(UUID actorId) {
        accessControlService.requireRole(actorId, RoleCode.USER);
        Customer customer = customerRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        return bookingRepository.findAllByCustomerIdOrderByStartsAtDesc(
                        customer.getId()
                )
                .stream()
                .map(this::toResponse)
                .toList();
    }

    private BookingResponse toResponse(Booking booking) {
        BookingResponse response = bookingMapper.toResponse(booking);
        if (booking.getClassSessionId() == null) {
            return response;
        }

        ClassSession session = classSessionRepository
                .findById(booking.getClassSessionId())
                .orElse(null);
        if (session == null || session.getCoachId() == null) {
            return response;
        }

        Coach coach = coachRepository.findById(session.getCoachId()).orElse(null);
        return new BookingResponse(
                response.id(),
                response.scheduleWeekId(),
                response.customerPackageId(),
                response.classSessionId(),
                session.getCoachId(),
                coach == null ? null : coach.getFullName(),
                response.planCode(),
                response.startsAt(),
                response.endsAt(),
                response.status()
        );
    }

    private void validateSlot(UUID branchId, Instant startsAt, Instant now) {
        if (startsAt.isBefore(now.plus(bookingProperties.lockMinutes(), ChronoUnit.MINUTES))) {
            throw new AppException(ErrorCode.BOOKING_SLOT_LOCKED);
        }
        BranchOperationSettings operationSettings = operationSettingsRepository.findById(branchId)
                .orElseGet(() -> new BranchOperationSettings(branchId));
        LocalTime openingStart = operationSettings.effectiveOpeningStart(
                bookingProperties.openingStart(),
                bookingProperties.openingEnd()
        );
        LocalTime openingEnd = operationSettings.effectiveOpeningEnd(
                bookingProperties.openingStart(),
                bookingProperties.openingEnd()
        );
        ZonedDateTime local = startsAt.atZone(ScheduleWeekLifecycle.BUSINESS_ZONE);
        if (local.getMinute() != 0
                || local.getSecond() != 0
                || local.getNano() != 0
                || local.toLocalTime().isBefore(openingStart)
                || local.toLocalTime().plusHours(1).isAfter(openingEnd)) {
            throw new AppException(ErrorCode.BOOKING_SLOT_INVALID_TIME);
        }
    }

    private boolean assignPublishedSlotIfAvailable(
            Booking booking,
            CustomerPackage customerPackage
    ) {
        List<ClassSession> sessions = classSessionRepository
                .findAllByScheduleWeekIdAndStartsAtAndPlanCodeAndCapacityAndStatusInOrderByCreatedAtAsc(
                        booking.getScheduleWeekId(),
                        booking.getStartsAt(),
                        customerPackage.getPlanCode(),
                        customerPackage.getCapacity(),
                        EnumSet.of(
                                ClassSessionStatus.PUBLISHED,
                                ClassSessionStatus.IN_PROGRESS
                        )
        );
        if (sessions.isEmpty()) {
            return false;
        }
        for (ClassSession session : sessions) {
            long occupied = bookingRepository.countOccupyingByClassSessionId(
                    session.getId()
            );
            if (occupied < session.getCapacity()) {
                booking.assignTo(session.getId(), clock.instant());
                return true;
            }
        }
        throw new AppException(ErrorCode.BOOKING_SLOT_FULL);
    }

    private void notifyCustomer(
            Customer customer,
            UUID branchId,
            String type,
            String title,
            String body,
            String targetType,
            String targetId
    ) {
        notificationService.createIfAbsent(
                customer.getUserAccount().getId(),
                branchId,
                type,
                title,
                body,
                targetType,
                targetId
        );
    }

    private void notifyAssignedCoachIfAny(
            Booking booking,
            String type,
            String title,
            String body
    ) {
        if (booking.getClassSessionId() == null) {
            return;
        }
        classSessionRepository.findById(booking.getClassSessionId())
                .filter(session -> session.getCoachId() != null)
                .flatMap(session -> coachRepository.findById(session.getCoachId()))
                .ifPresent(coach -> notificationService.createIfAbsent(
                        coach.getUserAccount().getId(),
                        booking.getBranchId(),
                        type,
                        title,
                        body,
                        "BOOKING",
                        booking.getId().toString()
                ));
    }
}
