package com.gymgirl.backend.schedule.service;

import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import org.springframework.stereotype.Component;

@Component
public class ScheduleWeekLifecycle {

    public static final ZoneId BUSINESS_ZONE = ZoneId.of("Asia/Ho_Chi_Minh");

    public ScheduleWeekStatus resolve(
            LocalDate weekStart,
            ScheduleWeekStatus currentStatus,
            Instant now
    ) {
        requireMonday(weekStart);
        Instant trainingStartsAt = atStartOfDay(weekStart);
        Instant trainingEndsAt = atStartOfDay(weekStart.plusWeeks(1));

        if (!now.isBefore(trainingEndsAt)) {
            return ScheduleWeekStatus.COMPLETED;
        }
        if (!now.isBefore(trainingStartsAt)) {
            return ScheduleWeekStatus.IN_PROGRESS;
        }
        if (currentStatus == ScheduleWeekStatus.PUBLISHED) {
            return ScheduleWeekStatus.PUBLISHED;
        }
        if (!now.isBefore(at(weekStart.minusDays(1), LocalTime.of(18, 0)))) {
            return ScheduleWeekStatus.SCHEDULING;
        }
        if (!now.isBefore(atStartOfDay(weekStart.minusDays(3)))) {
            return ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN;
        }
        if (!now.isBefore(at(weekStart.minusDays(4), LocalTime.of(22, 0)))) {
            return ScheduleWeekStatus.PREPARING_CUSTOMER_BOOKING;
        }
        if (!now.isBefore(atStartOfDay(weekStart.minusWeeks(1)))) {
            return ScheduleWeekStatus.PT_AVAILABILITY_OPEN;
        }
        return ScheduleWeekStatus.PLANNED;
    }

    public LocalDate currentWeekStart(Instant now) {
        return now.atZone(BUSINESS_ZONE)
                .toLocalDate()
                .with(DayOfWeek.MONDAY);
    }

    public boolean isPublishWindow(LocalDate weekStart, Instant now) {
        requireMonday(weekStart);
        Instant opensAt = at(weekStart.minusDays(1), LocalTime.of(18, 0));
        Instant closesAt = at(weekStart.minusDays(1), LocalTime.of(22, 0));
        return !now.isBefore(opensAt) && now.isBefore(closesAt);
    }

    public Instant atStartOfDay(LocalDate date) {
        return date.atStartOfDay(BUSINESS_ZONE).toInstant();
    }

    public Instant at(LocalDate date, LocalTime time) {
        return ZonedDateTime.of(date, time, BUSINESS_ZONE).toInstant();
    }

    private void requireMonday(LocalDate weekStart) {
        if (weekStart.getDayOfWeek() != DayOfWeek.MONDAY) {
            throw new IllegalArgumentException("weekStart must be a Monday");
        }
    }
}
