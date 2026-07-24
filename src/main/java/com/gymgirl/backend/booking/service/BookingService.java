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
import com.gymgirl.backend.booking.entity.BookingRescheduleRequest;
import com.gymgirl.backend.booking.mapper.BookingMapper;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.booking.repository.BookingRescheduleRequestRepository;
import com.gymgirl.backend.config.properties.BookingProperties;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.service.ScheduleWeekLifecycle;
import com.gymgirl.backend.schedule.service.ScheduleWeekService;
import java.time.Clock;
import java.time.Instant;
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
    private final BookingRescheduleRequestRepository rescheduleRequestRepository;
    private final CustomerRepository customerRepository;
    private final CustomerPackageRepository customerPackageRepository;
    private final ClassSessionRepository classSessionRepository;
    private final ScheduleWeekService scheduleWeekService;
    private final AccessControlService accessControlService;
    private final BookingMapper bookingMapper;
    private final BookingProperties bookingProperties;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public BookingResponse create(UUID actorId, CreateBookingRequest request) {
        accessControlService.requireRole(actorId, RoleCode.USER);
        Customer customer = customerRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        CustomerPackage customerPackage = customerPackageRepository
                .findCurrentForUpdate(customer.getId(), CustomerPackageStatus.ACTIVE)
                .orElseThrow(() -> new AppException(
                        ErrorCode.INVALID_REQUEST,
                        "Khách hàng không có gói ACTIVE"
                ));
        if (customerPackage.getRemainingSessions() <= 0) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Gói đã hết buổi");
        }

        Instant now = clock.instant();
        validateSlot(request.startsAt(), now);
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
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Khách đã có một lịch tập trong ngày"
            );
        }

        ScheduleWeek scheduleWeek = scheduleWeekService.resolveWeek(
                customerPackage.getBranchId(),
                localDate.with(java.time.DayOfWeek.MONDAY),
                now
        );
        if (scheduleWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN
                && scheduleWeek.getStatus() != ScheduleWeekStatus.PUBLISHED
                && scheduleWeek.getStatus() != ScheduleWeekStatus.IN_PROGRESS) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Tuần này chưa mở hoặc đã khóa đăng ký"
            );
        }

        Booking booking = new Booking(
                UUID.randomUUID(),
                scheduleWeek,
                customerPackage,
                request.startsAt(),
                now
        );
        if (scheduleWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN) {
            assignPublishedSlot(booking, customerPackage);
        }
        bookingRepository.save(booking);
        BookingResponse response = bookingMapper.toResponse(booking);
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
        return response;
    }

    @Transactional
    public BookingResponse cancel(UUID actorId, UUID bookingId) {
        accessControlService.requireRole(actorId, RoleCode.USER);
        Customer customer = customerRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        if (!booking.getCustomerId().equals(customer.getId())) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
        if (booking.getStatus() != BookingStatus.REGISTERED
                && booking.getStatus() != BookingStatus.ASSIGNED) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Trạng thái booking không cho phép hủy"
            );
        }
        Instant now = clock.instant();
        if (booking.getStartsAt().isBefore(
                now.plus(bookingProperties.lockMinutes(), ChronoUnit.MINUTES)
        )) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Ca tập đã khóa hủy"
            );
        }
        BookingResponse before = bookingMapper.toResponse(booking);
        booking.cancel(now);
        BookingResponse response = bookingMapper.toResponse(booking);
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
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        Booking original = bookingRepository.findByIdForUpdate(bookingId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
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
                throw new AppException(
                        ErrorCode.INVALID_REQUEST,
                        "Idempotency-Key đã được dùng cho giờ khác"
                );
            }
            return bookingMapper.toResponse(
                    bookingRepository.findById(existing.getResultBookingId())
                            .orElseThrow(() -> new AppException(
                                    ErrorCode.RESOURCE_NOT_FOUND
                            ))
            );
        }

        if (original.getStatus() != BookingStatus.REGISTERED
                && original.getStatus() != BookingStatus.ASSIGNED) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Trạng thái booking không cho phép đổi lịch"
            );
        }
        Instant now = clock.instant();
        if (original.getStartsAt().isBefore(
                now.plus(bookingProperties.lockMinutes(), ChronoUnit.MINUTES)
        )) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Lịch cũ đã khóa thay đổi"
            );
        }
        validateSlot(request.startsAt(), now);
        if (original.getStartsAt().equals(request.startsAt())) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Giờ mới phải khác giờ hiện tại"
            );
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
                        ErrorCode.INVALID_REQUEST,
                        "Gói của booking không còn hoạt động"
                ));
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
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Khách đã có một lịch tập khác trong ngày"
            );
        }

        ScheduleWeek targetWeek = scheduleWeekService.resolveWeek(
                customerPackage.getBranchId(),
                targetDate.with(java.time.DayOfWeek.MONDAY),
                now
        );
        if (targetWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN
                && targetWeek.getStatus() != ScheduleWeekStatus.PUBLISHED
                && targetWeek.getStatus() != ScheduleWeekStatus.IN_PROGRESS) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Tuần của lịch mới chưa mở đăng ký"
            );
        }

        Booking replacement = new Booking(
                UUID.randomUUID(),
                targetWeek,
                customerPackage,
                request.startsAt(),
                now
        );
        if (targetWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN) {
            assignPublishedSlot(replacement, customerPackage);
        }
        bookingRepository.save(replacement);
        BookingResponse before = bookingMapper.toResponse(original);
        original.cancel(now);
        rescheduleRequestRepository.save(new BookingRescheduleRequest(
                UUID.randomUUID(),
                original.getId(),
                replacement.getId(),
                normalizedKey,
                request.startsAt(),
                now
        ));

        BookingResponse response = bookingMapper.toResponse(replacement);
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
        return response;
    }

    @Transactional(readOnly = true)
    public List<BookingResponse> listMine(UUID actorId) {
        accessControlService.requireRole(actorId, RoleCode.USER);
        Customer customer = customerRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        return bookingRepository.findAllByCustomerIdOrderByStartsAtDesc(
                        customer.getId()
                )
                .stream()
                .map(bookingMapper::toResponse)
                .toList();
    }

    private void validateSlot(Instant startsAt, Instant now) {
        if (startsAt.isBefore(now.plus(bookingProperties.lockMinutes(), ChronoUnit.MINUTES))) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Ca tập đã khóa đăng ký"
            );
        }
        ZonedDateTime local = startsAt.atZone(ScheduleWeekLifecycle.BUSINESS_ZONE);
        if (local.getMinute() != 0
                || local.getSecond() != 0
                || local.getNano() != 0
                || local.getHour() < 7
                || local.getHour() > 21) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Ca tập phải bắt đầu đúng giờ từ 07:00 đến 21:00"
            );
        }
    }

    private void assignPublishedSlot(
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
        for (ClassSession session : sessions) {
            long occupied = bookingRepository
                    .countByClassSessionIdAndStatusIn(
                            session.getId(),
                            EnumSet.of(
                                    BookingStatus.ASSIGNED,
                                    BookingStatus.CHECKED_IN,
                                    BookingStatus.COMPLETED
                            )
                    );
            if (occupied < session.getCapacity()) {
                booking.assignTo(session.getId(), clock.instant());
                return;
            }
        }
        throw new AppException(
                ErrorCode.INVALID_REQUEST,
                "Ca tập đã đủ chỗ"
        );
    }
}
