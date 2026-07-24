package com.gymgirl.backend.schedule;

import com.gymgirl.backend.schedule.service.ScheduleDeadlineAlertService;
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
class ScheduleDeadlineAlertIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID OWNER_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");
    private static final Instant SUNDAY_AT_20 =
            Instant.parse("2026-07-26T13:00:00Z");
    private static final LocalDate TARGET_WEEK =
            LocalDate.of(2026, 7, 27);

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    ScheduleDeadlineAlertService alertService;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @BeforeEach
    void seedPublishedBranch() {
        UUID publishedBranchId = UUID.randomUUID();
        jdbcTemplate.update(
                """
                INSERT INTO gym_branches (id, code, name, status)
                VALUES (?, ?, 'Chi nhánh đã publish', 'ACTIVE')
                """,
                publishedBranchId,
                "PUBLISHED-" + publishedBranchId
        );
        jdbcTemplate.update(
                """
                INSERT INTO admin_branch_access (admin_id, branch_id)
                VALUES (?, ?)
                """,
                OWNER_ADMIN_ID,
                publishedBranchId
        );
        jdbcTemplate.update(
                """
                INSERT INTO schedule_weeks (
                    id, branch_id, week_start, status, published_at,
                    created_at, updated_at
                ) VALUES (?, ?, ?, 'PUBLISHED', ?, ?, ?)
                """,
                UUID.randomUUID(),
                publishedBranchId,
                Date.valueOf(TARGET_WEEK),
                Timestamp.from(SUNDAY_AT_20.minusSeconds(60)),
                Timestamp.from(SUNDAY_AT_20),
                Timestamp.from(SUNDAY_AT_20)
        );
    }

    @Test
    void alertsBranchAdminsAtBothDeadlinesWithoutDuplicates() {
        assertThat(alertService.createUnpublishedAlerts(
                SUNDAY_AT_20,
                "20:00"
        )).isEqualTo(1);
        assertThat(alertService.createUnpublishedAlerts(
                SUNDAY_AT_20,
                "20:00"
        )).isZero();
        assertThat(alertService.createUnpublishedAlerts(
                SUNDAY_AT_20.plusSeconds(90 * 60),
                "21:30"
        )).isEqualTo(1);
        assertThat(alertService.createUnpublishedAlerts(
                SUNDAY_AT_20.plusSeconds(90 * 60),
                "21:30"
        )).isZero();

        assertThat(jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*)
                FROM outbox_events
                WHERE event_type = 'SCHEDULE_PUBLISH_DEADLINE_ALERT'
                """,
                Integer.class
        )).isEqualTo(2);
        assertThat(jdbcTemplate.queryForList(
                """
                SELECT payload ->> 'alertTime'
                FROM outbox_events
                WHERE event_type = 'SCHEDULE_PUBLISH_DEADLINE_ALERT'
                ORDER BY payload ->> 'alertTime'
                """,
                String.class
        )).containsExactly("20:00", "21:30");
        assertThat(jdbcTemplate.queryForList(
                """
                SELECT DISTINCT payload ->> 'recipientUserId'
                FROM outbox_events
                WHERE event_type = 'SCHEDULE_PUBLISH_DEADLINE_ALERT'
                """,
                String.class
        )).containsExactly(OWNER_ADMIN_ID.toString());
        assertThat(jdbcTemplate.queryForList(
                """
                SELECT DISTINCT payload ->> 'branchId'
                FROM outbox_events
                WHERE event_type = 'SCHEDULE_PUBLISH_DEADLINE_ALERT'
                """,
                String.class
        )).containsExactly(DEFAULT_BRANCH_ID.toString());
    }
}
