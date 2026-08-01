package com.gymgirl.backend.booking.service;

import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.booking.dto.response.BookingDemandResponse;
import com.gymgirl.backend.booking.repository.BookingDemandRow;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.repository.ScheduleWeekRepository;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BookingDemandService {

    private final BookingRepository bookingRepository;
    private final CoachRepository coachRepository;
    private final ScheduleWeekRepository scheduleWeekRepository;
    private final AccessControlService accessControlService;
    private final BookingDemandCalculator calculator;

    @Transactional(readOnly = true)
    public List<BookingDemandResponse> summarize(
            UUID actorId,
            UUID branchId,
            UUID scheduleWeekId
    ) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        ScheduleWeek scheduleWeek = scheduleWeekRepository.findById(scheduleWeekId)
                .filter(week -> week.getBranchId().equals(branchId))
                .orElseThrow(() -> new AppException(
                        ErrorCode.SCHEDULE_WEEK_NOT_FOUND
                ));
        List<BookingDemandRow> rows = bookingRepository.summarizeDemand(
                scheduleWeek.getId(),
                branchId
        );

        Map<Instant, Integer> requiredBySlot = new HashMap<>();
        for (BookingDemandRow row : rows) {
            requiredBySlot.merge(
                    row.getStartsAt(),
                    calculator.classCount(row.getBookingCount(), row.getPlanCapacity()),
                    Integer::sum
            );
        }

        Map<Instant, Integer> availableBySlot = new HashMap<>();
        return rows.stream()
                .map(row -> response(
                        scheduleWeekId,
                        branchId,
                        row,
                        requiredBySlot,
                        availableBySlot
                ))
                .toList();
    }

    private BookingDemandResponse response(
            UUID scheduleWeekId,
            UUID branchId,
            BookingDemandRow row,
            Map<Instant, Integer> requiredBySlot,
            Map<Instant, Integer> availableBySlot
    ) {
        Instant endsAt = row.getStartsAt().plus(1, ChronoUnit.HOURS);
        int classCount = calculator.classCount(
                row.getBookingCount(),
                row.getPlanCapacity()
        );
        int available = availableBySlot.computeIfAbsent(
                row.getStartsAt(),
                startsAt -> coachRepository.countAvailableForSlot(
                        branchId,
                        startsAt,
                        endsAt
                )
        );
        int totalRequired = requiredBySlot.get(row.getStartsAt());
        return new BookingDemandResponse(
                scheduleWeekId,
                branchId,
                row.getStartsAt(),
                endsAt,
                row.getPlanCode(),
                row.getPlanCapacity(),
                row.getBookingCount(),
                classCount,
                classCount * row.getPlanCapacity(),
                classCount,
                available,
                totalRequired,
                calculator.missingCoachCount(totalRequired, available)
        );
    }
}
