package com.gymgirl.backend.notification;

import static org.assertj.core.api.Assertions.assertThat;

import com.gymgirl.backend.notification.entity.UserNotification;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class UserNotificationEntityTest {

    @Test
    void markReadIsIdempotent() {
        Instant createdAt = Instant.parse("2026-07-26T10:00:00Z");
        Instant firstRead = Instant.parse("2026-07-26T10:05:00Z");
        UserNotification notification = new UserNotification(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                "BOOKING_ASSIGNED",
                "Lịch đã xác nhận",
                "PT đã được phân.",
                "Booking",
                UUID.randomUUID().toString(),
                createdAt
        );

        notification.markRead(firstRead);
        notification.markRead(firstRead.plusSeconds(60));

        assertThat(notification.getReadAt()).isEqualTo(firstRead);
    }
}
