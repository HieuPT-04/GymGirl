package com.gymgirl.backend.schedule;

import com.gymgirl.backend.schedule.model.ScheduleWeekStatus;
import com.gymgirl.backend.schedule.service.ScheduleWeekLifecycle;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ScheduleWeekLifecycleTest {

    private static final LocalDate WEEK_START = LocalDate.of(2026, 7, 27);
    private final ScheduleWeekLifecycle lifecycle = new ScheduleWeekLifecycle();

    @Test
    void followsEveryBusinessBoundaryInVietnamTime() {
        assertStatus("2026-07-19T16:59:59Z", ScheduleWeekStatus.PLANNED);
        assertStatus("2026-07-19T17:00:00Z", ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN);
        assertStatus("2026-07-24T14:59:59Z", ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN);
        assertStatus("2026-07-24T15:00:00Z", ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN);
        assertStatus("2026-07-26T13:59:59Z", ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN);
        assertStatus("2026-07-26T14:00:00Z", ScheduleWeekStatus.SCHEDULING);
        assertStatus("2026-07-26T17:00:00Z", ScheduleWeekStatus.IN_PROGRESS);
        assertStatus("2026-08-02T17:00:00Z", ScheduleWeekStatus.COMPLETED);
    }

    @Test
    void preservesPublishedUntilTrainingStarts() {
        assertThat(lifecycle.resolve(
                WEEK_START,
                ScheduleWeekStatus.PUBLISHED,
                Instant.parse("2026-07-26T15:00:00Z")
        )).isEqualTo(ScheduleWeekStatus.PUBLISHED);
    }

    @Test
    void usesVietnamBusinessDateInsteadOfServerOffset() {
        Instant sameMoment = ZonedDateTime.of(
                2026,
                7,
                24,
                0,
                0,
                0,
                0,
                ZoneOffset.ofHours(7)
        ).toInstant();

        assertThat(lifecycle.resolve(
                WEEK_START,
                ScheduleWeekStatus.PLANNED,
                sameMoment
        )).isEqualTo(ScheduleWeekStatus.CUSTOMER_BOOKING_OPEN);
    }

    @Test
    void publishWindowEndsAtSundayTwentyTwoVietnamTime() {
        assertThat(lifecycle.isPublishWindow(
                WEEK_START,
                Instant.parse("2026-07-26T10:59:59Z")
        )).isFalse();
        assertThat(lifecycle.isPublishWindow(
                WEEK_START,
                Instant.parse("2026-07-26T11:00:00Z")
        )).isTrue();
        assertThat(lifecycle.isPublishWindow(
                WEEK_START,
                Instant.parse("2026-07-26T14:59:59Z")
        )).isTrue();
        assertThat(lifecycle.isPublishWindow(
                WEEK_START,
                Instant.parse("2026-07-26T15:00:00Z")
        )).isFalse();
    }

    @Test
    void opensPtAvailabilityFromMondayUntilFridayTwentyTwo() {
        assertThat(lifecycle.isPtAvailabilityWindow(
                WEEK_START, Instant.parse("2026-07-19T16:59:59Z")
        )).isFalse();
        assertThat(lifecycle.isPtAvailabilityWindow(
                WEEK_START, Instant.parse("2026-07-19T17:00:00Z")
        )).isTrue();
        assertThat(lifecycle.isPtAvailabilityWindow(
                WEEK_START, Instant.parse("2026-07-24T14:59:59Z")
        )).isTrue();
        assertThat(lifecycle.isPtAvailabilityWindow(
                WEEK_START, Instant.parse("2026-07-24T15:00:00Z")
        )).isFalse();
    }

    private void assertStatus(String instant, ScheduleWeekStatus expected) {
        assertThat(lifecycle.resolve(
                WEEK_START,
                ScheduleWeekStatus.PLANNED,
                Instant.parse(instant)
        )).isEqualTo(expected);
    }
}
