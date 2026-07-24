package com.gymgirl.backend.schedule.repository;

import java.time.Instant;

public interface CustomerScheduleSlotRow {

    Instant getStartsAt();

    Instant getEndsAt();

    long getRemainingCapacity();
}
