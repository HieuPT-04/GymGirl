package com.gymgirl.backend.schedule.service;

import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.observability.SchedulerMonitor;
import com.gymgirl.backend.schedule.dto.response.ScheduleWeekResponse;
import com.gymgirl.backend.schedule.dto.response.CurrentNextScheduleWeeksResponse;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.mapper.ScheduleWeekMapper;
import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.repository.ScheduleWeekRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ScheduleWeekService {

    private final ScheduleWeekRepository scheduleWeekRepository;
    private final AccessControlService accessControlService;
    private final CoachRepository coachRepository;
    private final ScheduleWeekLifecycle lifecycle;
    private final SchedulerMonitor schedulerMonitor;
    private final ScheduleWeekMapper mapper;
    private final Clock clock;

    @Transactional
    public List<ScheduleWeekResponse> currentAndNext(UUID actorId, UUID branchId) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        Instant now = clock.instant();
        LocalDate currentWeek = lifecycle.currentWeekStart(now);
        return List.of(
                synchronize(branchId, currentWeek, now),
                synchronize(branchId, currentWeek.plusWeeks(1), now)
        ).stream().map(mapper::toResponse).toList();
    }

    @Transactional
    public CurrentNextScheduleWeeksResponse currentPair(
            UUID actorId,
            UUID branchId
    ) {
        List<ScheduleWeekResponse> weeks;
        if (accessControlService.hasRole(actorId, RoleCode.ADMIN)) {
            weeks = currentAndNext(actorId, branchId);
        } else {
            accessControlService.requireRole(actorId, RoleCode.PT);
            boolean coachBelongsToBranch = coachRepository.findByUserAccountId(actorId)
                    .map(coach -> coach.getBranchId().equals(branchId))
                    .orElse(false);
            if (!coachBelongsToBranch) {
                throw new AppException(ErrorCode.ACCESS_DENIED);
            }
            Instant now = clock.instant();
            LocalDate currentWeek = lifecycle.currentWeekStart(now);
            weeks = List.of(
                    synchronize(branchId, currentWeek, now),
                    synchronize(branchId, currentWeek.plusWeeks(1), now)
            ).stream().map(mapper::toResponse).toList();
        }
        return new CurrentNextScheduleWeeksResponse(weeks.get(0), weeks.get(1));
    }

    @Transactional
    public ScheduleWeek requireCustomerBookingOpen(
            UUID branchId,
            Instant startsAt,
            Instant now
    ) {
        LocalDate weekStart = startsAt.atZone(
                        ZoneId.of("Asia/Ho_Chi_Minh")
                )
                .toLocalDate()
                .with(java.time.DayOfWeek.MONDAY);
        ScheduleWeek scheduleWeek = synchronize(branchId, weekStart, now);
        if (scheduleWeek.getStatus() != ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN) {
            throw new com.gymgirl.backend.exception.AppException(
                    com.gymgirl.backend.exception.ErrorCode.BOOKING_WEEK_NOT_OPEN
            );
        }
        return scheduleWeek;
    }

    @Transactional
    public boolean isPtAvailabilityOpen(
            UUID branchId,
            Instant startsAt,
            Instant endsAt,
            Instant now
    ) {
        var startsDate = startsAt.atZone(ScheduleWeekLifecycle.BUSINESS_ZONE)
                .toLocalDate();
        var endsDate = endsAt.minusNanos(1)
                .atZone(ScheduleWeekLifecycle.BUSINESS_ZONE)
                .toLocalDate();
        LocalDate weekStart = startsDate.with(java.time.DayOfWeek.MONDAY);
        if (!endsDate.with(java.time.DayOfWeek.MONDAY).equals(weekStart)) {
            throw new com.gymgirl.backend.exception.AppException(
                    com.gymgirl.backend.exception.ErrorCode
                            .COACH_AVAILABILITY_OUTSIDE_WEEK
            );
        }
        // PT đăng ký từ đầu tuần đến hạn chót Thứ Sáu 22:00.
        // Không dùng status chung vì khung đặt lịch User bắt đầu sau đó.
        return lifecycle.isPtAvailabilityWindow(weekStart, now);
    }

    @Transactional
    public ScheduleWeek resolveWeek(
            UUID branchId,
            LocalDate weekStart,
            Instant now
    ) {
        return synchronize(branchId, weekStart, now);
    }

    @Scheduled(
            cron = "${app.scheduler.schedule-week-cron:0 */15 * * * *}",
            zone = "${app.scheduler.timezone:Asia/Ho_Chi_Minh}"
    )
    @SchedulerLock(
            name = "scheduleWeekSynchronization",
            lockAtMostFor = "PT10M",
            lockAtLeastFor = "PT5S"
    )
    @Transactional
    public void synchronizeAll() {
        schedulerMonitor.run("schedule_week_synchronization", () -> {
            Instant now = clock.instant();
            LocalDate currentWeek = lifecycle.currentWeekStart(now);
            for (UUID branchId : scheduleWeekRepository.findActiveBranchIds()) {
                synchronize(branchId, currentWeek, now);
                synchronize(branchId, currentWeek.plusWeeks(1), now);
            }
            scheduleWeekRepository.findAllByOrderByWeekStartAsc()
                    .forEach(scheduleWeek -> synchronize(scheduleWeek, now));
        });
    }

    private ScheduleWeek synchronize(UUID branchId, LocalDate weekStart, Instant now) {
        ScheduleWeekStatus initialStatus = lifecycle.resolve(
                weekStart,
                ScheduleWeekStatus.PLANNED,
                now
        );
        scheduleWeekRepository.insertIfAbsent(
                UUID.randomUUID(),
                branchId,
                weekStart,
                initialStatus.name(),
                now
        );
        ScheduleWeek scheduleWeek = scheduleWeekRepository
                .findByBranchIdAndWeekStart(branchId, weekStart)
                .orElseThrow(() -> new IllegalStateException(
                        "Schedule week could not be initialized"
                ));
        synchronize(scheduleWeek, now);
        return scheduleWeek;
    }

    private void synchronize(ScheduleWeek scheduleWeek, Instant now) {
        ScheduleWeekStatus resolved = lifecycle.resolve(
                scheduleWeek.getWeekStart(),
                scheduleWeek.getStatus(),
                now
        );
        scheduleWeek.synchronize(resolved, now);
    }
}
