package com.gymgirl.backend.booking.service;

import com.gymgirl.backend.observability.SchedulerMonitor;
import lombok.RequiredArgsConstructor;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class BookingExpirationScheduledJob {

    private final BookingExpirationService bookingExpirationService;
    private final SchedulerMonitor schedulerMonitor;

    @Scheduled(
            cron = "${app.scheduler.booking-expiration-cron:0 * * * * *}",
            zone = "${app.scheduler.timezone:Asia/Ho_Chi_Minh}"
    )
    @SchedulerLock(
            name = "bookingExpiration",
            lockAtMostFor = "PT50S"
    )
    public void expireDueBookings() {
        schedulerMonitor.run(
                "booking_expiration",
                bookingExpirationService::expireDueBookings
        );
    }
}
