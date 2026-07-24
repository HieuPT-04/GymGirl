package com.gymgirl.backend.booking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.booking.dto.request.CreateBookingRequest;
import com.gymgirl.backend.booking.dto.response.BookingResponse;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.mapper.BookingMapper;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.config.properties.BookingProperties;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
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
    private final CustomerRepository customerRepository;
    private final CustomerPackageRepository customerPackageRepository;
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
        ScheduleWeek scheduleWeek = scheduleWeekService.requireCustomerBookingOpen(
                customerPackage.getBranchId(),
                request.startsAt(),
                now
        );
        Instant endsAt = request.startsAt().plus(1, ChronoUnit.HOURS);
        if (bookingRepository
                .existsByCustomerIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThan(
                        customer.getId(),
                        ACTIVE_BOOKING_STATUSES,
                        endsAt,
                        request.startsAt()
                )) {
            throw new AppException(ErrorCode.INVALID_REQUEST, "Khách đã có lịch trùng ca");
        }

        Booking booking = bookingRepository.save(new Booking(
                UUID.randomUUID(),
                scheduleWeek,
                customerPackage,
                request.startsAt(),
                now
        ));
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
}
