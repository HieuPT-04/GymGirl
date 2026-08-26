package com.gymgirl.backend.reminder;

import com.gymgirl.backend.reminder.service.ClassReminderService;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("dev")
@Testcontainers
class ClassReminderIntegrationTest {

    private static final UUID BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");
    private static final Instant NOW =
            Instant.parse("2026-07-27T02:00:00Z");
    private static final Instant CLASS_START =
            Instant.parse("2026-07-27T02:30:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    JdbcTemplate jdbcTemplate;

    @Autowired
    ClassReminderService reminderService;

    private UUID classSessionId;
    private UUID ptAccountId;
    private UUID assignedUserAccountId;
    private UUID assignedBookingId;
    private UUID cancelledBookingId;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add(
                "app.scheduler.reminder-cron",
                () -> "0 0 0 1 1 *"
        );
    }

    @BeforeEach
    void seedClassAndBookings() {
        ptAccountId = UUID.randomUUID();
        UUID coachId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                ptAccountId,
                phone("08", ptAccountId)
        );
        jdbcTemplate.update(
                """
                INSERT INTO coaches (
                    id, user_account_id, branch_id, full_name,
                    employment_type, status
                ) VALUES (?, ?, ?, 'PT nhận nhắc lịch', 'FULL_TIME', 'ACTIVE')
                """,
                coachId,
                ptAccountId,
                BRANCH_ID
        );
        UUID scheduleWeekId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO schedule_weeks (
                    id, branch_id, week_start, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'PUBLISHED', ?, ?)
                """,
                scheduleWeekId,
                BRANCH_ID,
                Date.valueOf(LocalDate.of(2026, 7, 27)),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        classSessionId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO class_sessions (
                    id, schedule_week_id, branch_id, coach_id, plan_code,
                    capacity, starts_at, ends_at, status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?, 'PUBLISHED', ?, ?)
                """,
                classSessionId,
                scheduleWeekId,
                BRANCH_ID,
                coachId,
                Timestamp.from(CLASS_START),
                Timestamp.from(CLASS_START.plusSeconds(3600)),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );

        CustomerPackageSeed assigned = seedCustomerPackage("07");
        assignedUserAccountId = assigned.userAccountId();
        assignedBookingId = seedBooking(
                scheduleWeekId,
                assigned,
                "ASSIGNED"
        );
        cancelledBookingId = seedBooking(
                scheduleWeekId,
                seedCustomerPackage("06"),
                "CANCELLED"
        );
    }

    @Test
    void createsOneDueReminderForPtAndEachActiveCustomer() {
        assertThat(reminderService.createDueReminders(NOW)).isEqualTo(2);
        assertThat(reminderService.createDueReminders(NOW)).isZero();

        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM outbox_events
                WHERE event_type IN ('CLASS_REMINDER_PT', 'CLASS_REMINDER_USER')
                """,
                Integer.class
        )).isEqualTo(2);
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT payload ->> 'recipientUserId'
                FROM outbox_events
                WHERE event_type = 'CLASS_REMINDER_PT'
                """,
                String.class
        )).isEqualTo(ptAccountId.toString());
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT payload ->> 'recipientUserId'
                FROM outbox_events
                WHERE event_type = 'CLASS_REMINDER_USER'
                """,
                String.class
        )).isEqualTo(assignedUserAccountId.toString());
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM outbox_events
                WHERE event_key = ?
                """,
                Integer.class,
                "class-reminder:user:" + assignedBookingId
        )).isEqualTo(1);
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM outbox_events
                WHERE event_key = ?
                """,
                Integer.class,
                "class-reminder:user:" + cancelledBookingId
        )).isZero();
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT payload ->> 'title'
                FROM outbox_events
                WHERE event_type = 'CLASS_REMINDER_USER'
                """,
                String.class
        )).isEqualTo("⏰ Sắp đến giờ tập");
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT payload ->> 'body'
                FROM outbox_events
                WHERE event_type = 'CLASS_REMINDER_USER'
                """,
                String.class
        )).isEqualTo(
                "Bạn có lịch tập \"Gói nhóm 1 PT / tối đa 5 khách\" lúc 09:30. "
                        + "Còn 30 phút nữa, hãy chuẩn bị nhé!"
        );
        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT payload ->> 'type'
                FROM outbox_events
                WHERE event_type = 'CLASS_REMINDER_USER'
                """,
                String.class
        )).isEqualTo("WORKOUT_REMINDER");
    }

    private CustomerPackageSeed seedCustomerPackage(String prefix) {
        UUID accountId = UUID.randomUUID();
        UUID customerId = UUID.randomUUID();
        UUID packageId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                accountId,
                phone(prefix, accountId)
        );
        jdbcTemplate.update(
                """
                INSERT INTO customers (
                    id, user_account_id, home_branch_id, full_name, status
                ) VALUES (?, ?, ?, 'Khách nhận nhắc lịch', 'ACTIVE')
                """,
                customerId,
                accountId,
                BRANCH_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO customer_packages (
                    id, customer_id, branch_id, package_plan_id, plan_code,
                    plan_name, price_vnd, capacity, total_sessions,
                    completed_sessions, status, idempotency_key,
                    request_fingerprint, activated_at, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, 'GROUP_1_TO_5', 'Gói nhóm',
                    2600000, 5, 12, 0, 'ACTIVE', ?, ?, ?, ?, ?
                )
                """,
                packageId,
                customerId,
                BRANCH_ID,
                PLAN_ID,
                "reminder-" + packageId,
                "r".repeat(64),
                Timestamp.from(NOW),
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return new CustomerPackageSeed(accountId, customerId, packageId);
    }

    private UUID seedBooking(
            UUID scheduleWeekId,
            CustomerPackageSeed seed,
            String status
    ) {
        UUID bookingId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO bookings (
                    id, schedule_week_id, customer_id, customer_package_id,
                    branch_id, plan_code, plan_capacity, starts_at, ends_at,
                    class_session_id, status, created_at, updated_at
                ) VALUES (
                    ?, ?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?,
                    ?, ?, ?, ?
                )
                """,
                bookingId,
                scheduleWeekId,
                seed.customerId(),
                seed.packageId(),
                BRANCH_ID,
                Timestamp.from(CLASS_START),
                Timestamp.from(CLASS_START.plusSeconds(3600)),
                classSessionId,
                status,
                Timestamp.from(NOW),
                Timestamp.from(NOW)
        );
        return bookingId;
    }

    private String phone(String prefix, UUID id) {
        return prefix + id.toString().replace("-", "").substring(0, 8);
    }

    private record CustomerPackageSeed(
            UUID userAccountId,
            UUID customerId,
            UUID packageId
    ) {
    }
}
