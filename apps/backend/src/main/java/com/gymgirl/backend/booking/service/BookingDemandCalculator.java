package com.gymgirl.backend.booking.service;

import org.springframework.stereotype.Component;

@Component
public class BookingDemandCalculator {

    public int classCount(long bookingCount, int capacity) {
        if (bookingCount < 0 || capacity <= 0) {
            throw new IllegalArgumentException("Invalid demand values");
        }
        return (int) ((bookingCount + capacity - 1) / capacity);
    }

    public int missingCoachCount(int required, int available) {
        return Math.max(0, required - available);
    }
}
