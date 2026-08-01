package com.gymgirl.backend.booking.repository;

import java.time.Instant;

public interface BookingDemandRow {

    Instant getStartsAt();

    String getPlanCode();

    int getPlanCapacity();

    long getBookingCount();
}
