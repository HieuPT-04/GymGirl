package com.gymgirl.backend.schedule.service;

import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.branch.entity.BranchOperationSettings;
import com.gymgirl.backend.branch.repository.BranchOperationSettingsRepository;
import com.gymgirl.backend.config.properties.BookingProperties;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import com.gymgirl.backend.schedule.dto.response.CustomerScheduleResponse;
import com.gymgirl.backend.schedule.dto.response.CustomerScheduleSlotResponse;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.model.CustomerSlotState;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.model.ScheduleWeekTab;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.repository.CustomerScheduleSlotRow;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.temporal.ChronoUnit;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.IntStream;
import java.util.stream.Stream;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CustomerScheduleService {

    private static final EnumSet<BookingStatus> VISIBLE_BOOKING_STATUSES =
            EnumSet.of(
                    BookingStatus.REGISTERED,
                    BookingStatus.ASSIGNED,
                    BookingStatus.CHECKED_IN,
                    BookingStatus.COMPLETED
            );

    private final CustomerRepository customerRepository;
    private final CustomerPackageRepository customerPackageRepository;
    private final BookingRepository bookingRepository;
    private final ClassSessionRepository classSessionRepository;
    private final ScheduleWeekService scheduleWeekService;
    private final ScheduleWeekLifecycle lifecycle;
    private final AccessControlService accessControlService;
    private final BookingProperties bookingProperties;
    private final BranchOperationSettingsRepository operationSettingsRepository;
    private final Clock clock;

    @Transactional
    public CustomerScheduleResponse get(
            UUID actorId,
            String requestedWeek
    ) {
        accessControlService.requireRole(actorId, RoleCode.USER);
        ScheduleWeekTab tab = parseTab(requestedWeek);
        Customer customer = customerRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        CustomerPackage customerPackage = customerPackageRepository
                .findByCustomerIdAndStatus(
                        customer.getId(),
                        CustomerPackageStatus.ACTIVE
                )
                .orElseThrow(() -> new AppException(
                        ErrorCode.CUSTOMER_ACTIVE_PACKAGE_NOT_FOUND
                ));

        Instant now = clock.instant();
        LocalDate currentWeekStart = lifecycle.currentWeekStart(now);
        LocalDate weekStart = tab == ScheduleWeekTab.CURRENT
                ? currentWeekStart
                : currentWeekStart.plusWeeks(1);
        ScheduleWeek scheduleWeek = scheduleWeekService.resolveWeek(
                customerPackage.getBranchId(),
                weekStart,
                now
        );
        Map<Instant, Booking> ownBookings = bookingRepository
                .findAllByCustomerIdAndScheduleWeekIdOrderByStartsAtAsc(
                        customer.getId(),
                        scheduleWeek.getId()
                )
                .stream()
                .filter(booking -> VISIBLE_BOOKING_STATUSES.contains(
                        booking.getStatus()
                ))
                .collect(Collectors.toMap(
                        Booking::getStartsAt,
                        Function.identity()
                ));

        List<CustomerScheduleSlotResponse> slots;
        if (isPublished(scheduleWeek.getStatus())) {
            slots = publishedSlotsWithPlanningFallback(
                    scheduleWeek,
                    customerPackage,
                    ownBookings,
                    now,
                    customerPackage.getBranchId()
            );
        } else {
            slots = planningSlots(
                    scheduleWeek,
                    ownBookings,
                    now,
                    customerPackage.getBranchId()
            );
        }
        return new CustomerScheduleResponse(
                scheduleWeek.getId(),
                tab,
                scheduleWeek.getWeekStart(),
                scheduleWeek.getStatus(),
                customerPackage.getPlanCode(),
                slots
        );
    }

    private List<CustomerScheduleSlotResponse> planningSlots(
            ScheduleWeek scheduleWeek,
            Map<Instant, Booking> ownBookings,
            Instant now,
            UUID branchId
    ) {
        boolean bookingOpen =
                scheduleWeek.getStatus() == ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN
                        || isPublished(scheduleWeek.getStatus());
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
        return Stream.iterate(
                        openingStart,
                        startsAt -> startsAt.isBefore(openingEnd),
                        startsAt -> startsAt.plusHours(1)
                )
                .flatMap(time -> IntStream.range(0, 7)
                        .boxed()
                        .map(day -> lifecycle.at(
                                scheduleWeek.getWeekStart().plusDays(day),
                                time
                        )))
                .map(startsAt -> planningSlot(
                        startsAt,
                        ownBookings.get(startsAt),
                        bookingOpen,
                        now
                ))
                .toList();
    }

    private CustomerScheduleSlotResponse planningSlot(
            Instant startsAt,
            Booking booking,
            boolean bookingOpen,
            Instant now
    ) {
        boolean locked = isLocked(startsAt, now);
        if (booking != null) {
            return slot(
                    startsAt,
                    booking,
                    CustomerSlotState.REGISTERED,
                    "Bạn đã đăng ký",
                    null,
                    locked
            );
        }
        if (locked) {
            return slot(
                    startsAt,
                    null,
                    CustomerSlotState.LOCKED,
                    "Đã khóa đăng ký",
                    null,
                    true
            );
        }
        if (bookingOpen) {
            return slot(
                    startsAt,
                    null,
                    CustomerSlotState.BOOKING_OPEN,
                    "Đang nhận đăng ký",
                    null,
                    false
            );
        }
        return slot(
                startsAt,
                null,
                CustomerSlotState.NOT_OPEN,
                "Chưa mở đăng ký",
                null,
                false
        );
    }

    private List<CustomerScheduleSlotResponse> publishedSlots(
            ScheduleWeek scheduleWeek,
            CustomerPackage customerPackage,
            Map<Instant, Booking> ownBookings,
            Instant now
    ) {
        return classSessionRepository.summarizePublishedSlots(
                        scheduleWeek.getId(),
                        customerPackage.getPlanCode(),
                        customerPackage.getCapacity()
                )
                .stream()
                .map(row -> publishedSlot(
                        row,
                        ownBookings.get(row.getStartsAt()),
                        now
                ))
                .toList();
    }

    private List<CustomerScheduleSlotResponse> publishedSlotsWithPlanningFallback(
            ScheduleWeek scheduleWeek,
            CustomerPackage customerPackage,
            Map<Instant, Booking> ownBookings,
            Instant now,
            UUID branchId
    ) {
        Map<Instant, CustomerScheduleSlotResponse> publishedByStart =
                publishedSlots(scheduleWeek, customerPackage, ownBookings, now)
                        .stream()
                        .collect(Collectors.toMap(
                                CustomerScheduleSlotResponse::startsAt,
                                Function.identity(),
                                (existing, replacement) -> existing
                        ));
        return planningSlots(scheduleWeek, ownBookings, now, branchId)
                .stream()
                .map(slot -> publishedByStart.getOrDefault(slot.startsAt(), slot))
                .toList();
    }

    private CustomerScheduleSlotResponse publishedSlot(
            CustomerScheduleSlotRow row,
            Booking booking,
            Instant now
    ) {
        boolean locked = isLocked(row.getStartsAt(), now);
        int remaining = Math.toIntExact(row.getRemainingCapacity());
        if (booking != null) {
            return slot(
                    row.getStartsAt(),
                    booking,
                    CustomerSlotState.REGISTERED,
                    "Bạn đã đăng ký",
                    remaining,
                    locked
            );
        }
        if (locked) {
            return slot(
                    row.getStartsAt(),
                    null,
                    CustomerSlotState.LOCKED,
                    "Đã khóa đăng ký",
                    remaining,
                    true
            );
        }
        if (remaining == 0) {
            return slot(
                    row.getStartsAt(),
                    null,
                    CustomerSlotState.FULL,
                    "Đã đủ chỗ",
                    0,
                    false
            );
        }
        return slot(
                row.getStartsAt(),
                null,
                CustomerSlotState.AVAILABLE,
                "Còn " + remaining + " chỗ",
                remaining,
                false
        );
    }

    private CustomerScheduleSlotResponse slot(
            Instant startsAt,
            Booking booking,
            CustomerSlotState state,
            String message,
            Integer remaining,
            boolean locked
    ) {
        return new CustomerScheduleSlotResponse(
                startsAt,
                startsAt.plus(1, ChronoUnit.HOURS),
                booking == null ? null : booking.getId(),
                booking == null ? null : booking.getStatus(),
                state,
                message,
                remaining,
                locked
        );
    }

    private boolean isLocked(Instant startsAt, Instant now) {
        return startsAt.isBefore(
                now.plus(bookingProperties.lockMinutes(), ChronoUnit.MINUTES)
        );
    }

    private boolean isPublished(ScheduleWeekStatus status) {
        return status == ScheduleWeekStatus.PUBLISHED
                || status == ScheduleWeekStatus.IN_PROGRESS
                || status == ScheduleWeekStatus.COMPLETED;
    }

    private ScheduleWeekTab parseTab(String value) {
        try {
            return ScheduleWeekTab.from(value);
        } catch (IllegalArgumentException exception) {
            throw new AppException(ErrorCode.SCHEDULE_WEEK_TAB_INVALID);
        }
    }
}
