package com.gymgirl.backend.schedule.mapper;

import com.gymgirl.backend.schedule.dto.response.ScheduleWeekResponse;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.service.ScheduleWeekLifecycle;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ScheduleWeekMapper {

    private final ScheduleWeekLifecycle lifecycle;

    public ScheduleWeekResponse toResponse(ScheduleWeek scheduleWeek) {
        var weekStart = scheduleWeek.getWeekStart();
        return new ScheduleWeekResponse(
                scheduleWeek.getId(),
                scheduleWeek.getBranchId(),
                weekStart,
                weekStart.plusWeeks(1),
                scheduleWeek.getStatus(),
                lifecycle.atStartOfDay(weekStart.minusWeeks(1)),
                lifecycle.at(weekStart.minusDays(4), java.time.LocalTime.of(22, 0)),
                lifecycle.atStartOfDay(weekStart.minusDays(3)),
                lifecycle.at(weekStart.minusDays(1), java.time.LocalTime.of(18, 0)),
                scheduleWeek.getPublishedAt()
        );
    }
}
