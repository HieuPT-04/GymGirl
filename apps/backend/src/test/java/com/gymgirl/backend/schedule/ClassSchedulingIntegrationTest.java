package com.gymgirl.backend.schedule;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.sql.Date;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("dev")
@Import(ClassSchedulingIntegrationTest.FixedClockConfig.class)
@Testcontainers
class ClassSchedulingIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID GROUP_PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");
    private static final UUID OWNER_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");
    private static final Instant SLOT_START =
            Instant.parse("2026-07-27T11:00:00Z");
    private static final Instant SUPPLEMENTAL_SLOT_START =
            Instant.parse("2026-07-27T12:00:00Z");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    MockMvc mockMvc;

    @Autowired
    ObjectMapper objectMapper;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @Test
    void adminCreatesExactClassesAssignsCoachesAndPublishesIdempotently()
            throws Exception {
        UUID scheduleWeekId = seedScheduleWeek();
        seedBookings(scheduleWeekId, 6);

        mockMvc.perform(post("/schedule-weeks/{id}/sessions", scheduleWeekId)
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(createSessionsBody(1)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("CLASS_SESSION_COUNT_MISMATCH"));

        MvcResult created = mockMvc.perform(
                        post("/schedule-weeks/{id}/sessions", scheduleWeekId)
                                .with(adminJwt())
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(createSessionsBody(2))
                )
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.length()").value(2))
                .andReturn();
        JsonNode sessions = body(created).path("data");
        UUID firstSessionId = UUID.fromString(sessions.get(0).path("id").asText());
        UUID secondSessionId = UUID.fromString(sessions.get(1).path("id").asText());
        UUID firstCoachId = seedFullTimeCoach();
        UUID secondCoachId = seedAvailableCoach();

        mockMvc.perform(get(
                        "/schedule-weeks/{id}/operations",
                        scheduleWeekId
                ).with(adminJwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.sessions.length()").value(2))
                .andExpect(jsonPath("$.data.bookings.length()").value(6))
                .andExpect(jsonPath("$.data.bookings[0].customerId").exists())
                .andExpect(jsonPath("$.data.bookings[0].customerPackageId").exists());

        assignCoach(firstSessionId, firstCoachId, 200);
        assignCoach(secondSessionId, firstCoachId, 409);

        mockMvc.perform(post("/schedule-weeks/{id}/publish", scheduleWeekId)
                        .with(adminJwt())
                        .header("Idempotency-Key", "publish-before-ready"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("CLASS_SESSION_COACH_REQUIRED"));
        assertThat(count(
                "SELECT COUNT(*) FROM bookings WHERE status = 'ASSIGNED'"
        )).isZero();
        assertThat(count("SELECT COUNT(*) FROM outbox_events")).isZero();

        assignCoach(secondSessionId, secondCoachId, 200);
        var executor = Executors.newFixedThreadPool(2);
        try {
            Callable<Integer> publish = () -> publish(scheduleWeekId, "publish-1");
            List<Integer> statuses = executor.invokeAll(List.of(publish, publish))
                    .stream()
                    .map(future -> {
                        try {
                            return future.get();
                        } catch (Exception exception) {
                            throw new AssertionError(exception);
                        }
                    })
                    .toList();
            assertThat(statuses).containsExactlyInAnyOrder(200, 200);
        } finally {
            executor.shutdownNow();
        }

        assertThat(count(
                "SELECT COUNT(*) FROM bookings WHERE status = 'ASSIGNED' "
                        + "AND class_session_id IS NOT NULL"
        )).isEqualTo(6);
        assertThat(count(
                "SELECT COUNT(*) FROM class_sessions WHERE status = 'PUBLISHED'"
        )).isEqualTo(2);
        assertThat(count("SELECT COUNT(*) FROM outbox_events")).isEqualTo(1);

        mockMvc.perform(get(
                        "/schedule-weeks/{id}/operations",
                        scheduleWeekId
                ).with(adminJwt()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.week.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.sessions[0].status").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.bookings[0].status").value("ASSIGNED"))
                .andExpect(jsonPath("$.data.bookings[0].classSessionId").exists());
        assertThat(count(
                "SELECT COUNT(*) FROM audit_logs "
                        + "WHERE action = 'SCHEDULE_WEEK_PUBLISHED'"
        )).isEqualTo(1);

        seedBookings(scheduleWeekId, 1, SUPPLEMENTAL_SLOT_START);
        mockMvc.perform(post(
                                "/schedule-weeks/{id}/supplemental-sessions",
                                scheduleWeekId
                        )
                        .with(adminJwt())
                        .header("Idempotency-Key", "supplemental-class")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startsAt": "2026-07-27T12:00:00Z",
                                  "planCode": "GROUP_1_TO_5",
                                  "planCapacity": 5,
                                  "coachId": "%s",
                                  "reason": "Mở thêm lớp theo nhu cầu tại quầy"
                                }
                                """.formatted(firstCoachId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.coachId")
                        .value(firstCoachId.toString()))
                .andExpect(jsonPath("$.data.assignedBookingCount").value(1));
        mockMvc.perform(post(
                                "/schedule-weeks/{id}/supplemental-sessions",
                                scheduleWeekId
                        )
                        .with(adminJwt())
                        .header("Idempotency-Key", "supplemental-class")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {
                                  "startsAt": "2026-07-27T12:00:00Z",
                                  "planCode": "GROUP_1_TO_5",
                                  "planCapacity": 5,
                                  "coachId": "%s",
                                  "reason": "Mở thêm lớp theo nhu cầu tại quầy"
                                }
                                """.formatted(firstCoachId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.data.status").value("PUBLISHED"))
                .andExpect(jsonPath("$.data.assignedBookingCount").value(1));
        assertThat(count(
                "SELECT COUNT(*) FROM supplemental_class_create_requests "
                        + "WHERE schedule_week_id = '" + scheduleWeekId + "'"
        )).isEqualTo(1);
        assertThat(count(
                "SELECT COUNT(*) FROM bookings WHERE starts_at = '"
                        + SUPPLEMENTAL_SLOT_START
                        + "' AND status = 'ASSIGNED' AND class_session_id IS NOT NULL"
        )).isEqualTo(1);
        assertThat(count(
                "SELECT COUNT(*) FROM audit_logs "
                        + "WHERE action = 'SUPPLEMENTAL_CLASS_SESSION_CREATED'"
        )).isEqualTo(1);
        assertThat(count(
                "SELECT COUNT(*) FROM user_notifications "
                        + "WHERE type = 'SUPPLEMENTAL_CLASS_ASSIGNED'"
        )).isEqualTo(1);

        mockMvc.perform(post("/schedule-weeks/{id}/publish", scheduleWeekId)
                        .with(adminJwt())
                        .header("Idempotency-Key", "another-key"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code")
                        .value("SCHEDULE_PUBLISH_WINDOW_CLOSED"));
    }

    private UUID seedScheduleWeek() {
        UUID id = UUID.randomUUID();
        Instant now = Instant.parse("2026-07-26T11:00:00Z");
        jdbcTemplate.update(
                """
                INSERT INTO schedule_weeks (
                    id, branch_id, week_start, status, created_at, updated_at
                ) VALUES (?, ?, ?, 'CUSTOMER_BOOKING_OPEN', ?, ?)
                """,
                id,
                DEFAULT_BRANCH_ID,
                Date.valueOf(LocalDate.of(2026, 7, 27)),
                Timestamp.from(now),
                Timestamp.from(now)
        );
        return id;
    }

    private void seedBookings(UUID scheduleWeekId, int count) {
        seedBookings(scheduleWeekId, count, SLOT_START);
    }

    private void seedBookings(
            UUID scheduleWeekId,
            int count,
            Instant startsAt
    ) {
        List<Object[]> rows = new ArrayList<>();
        Instant now = Instant.parse("2026-07-24T08:00:00Z");
        for (int index = 0; index < count; index++) {
            UUID accountId = UUID.randomUUID();
            UUID customerId = UUID.randomUUID();
            UUID packageId = UUID.randomUUID();
            jdbcTemplate.update(
                    "INSERT INTO user_accounts (id, normalized_phone, status) "
                            + "VALUES (?, ?, 'ACTIVE')",
                    accountId,
                    "09" + accountId.toString().replace("-", "").substring(0, 8)
            );
            jdbcTemplate.update(
                    """
                    INSERT INTO customers (
                        id, user_account_id, home_branch_id, full_name, status
                    ) VALUES (?, ?, ?, 'Khách xếp lịch', 'ACTIVE')
                    """,
                    customerId,
                    accountId,
                    DEFAULT_BRANCH_ID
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
                    DEFAULT_BRANCH_ID,
                    GROUP_PLAN_ID,
                    "schedule-" + packageId,
                    "b".repeat(64),
                    Timestamp.from(now),
                    Timestamp.from(now),
                    Timestamp.from(now)
            );
            rows.add(new Object[]{
                    UUID.randomUUID(),
                    scheduleWeekId,
                    customerId,
                    packageId,
                    DEFAULT_BRANCH_ID,
                    Timestamp.from(startsAt),
                    Timestamp.from(startsAt.plusSeconds(3600)),
                    Timestamp.from(now),
                    Timestamp.from(now)
            });
        }
        jdbcTemplate.batchUpdate(
                """
                INSERT INTO bookings (
                    id, schedule_week_id, customer_id, customer_package_id,
                    branch_id, plan_code, plan_capacity, starts_at, ends_at,
                    status, created_at, updated_at
                ) VALUES (?, ?, ?, ?, ?, 'GROUP_1_TO_5', 5, ?, ?, 'REGISTERED', ?, ?)
                """,
                rows
        );
    }

    private UUID seedAvailableCoach() {
        UUID accountId = UUID.randomUUID();
        UUID coachId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                accountId,
                "08" + accountId.toString().replace("-", "").substring(0, 8)
        );
        jdbcTemplate.update(
                """
                INSERT INTO coaches (
                    id, user_account_id, branch_id, full_name,
                    employment_type, status
                ) VALUES (?, ?, ?, 'PT xếp lịch', 'PART_TIME', 'ACTIVE')
                """,
                coachId,
                accountId,
                DEFAULT_BRANCH_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO coach_availabilities (
                    id, coach_id, branch_id, starts_at, ends_at, created_by
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                UUID.randomUUID(),
                coachId,
                DEFAULT_BRANCH_ID,
                Timestamp.from(SLOT_START),
                Timestamp.from(SLOT_START.plusSeconds(3600)),
                accountId
        );
        return coachId;
    }

    private UUID seedFullTimeCoach() {
        UUID accountId = UUID.randomUUID();
        UUID coachId = UUID.randomUUID();
        jdbcTemplate.update(
                "INSERT INTO user_accounts (id, normalized_phone, status) "
                        + "VALUES (?, ?, 'ACTIVE')",
                accountId,
                "07" + accountId.toString().replace("-", "").substring(0, 8)
        );
        jdbcTemplate.update(
                """
                INSERT INTO coaches (
                    id, user_account_id, branch_id, full_name,
                    employment_type, status
                ) VALUES (?, ?, ?, 'PT toàn thời gian', 'FULL_TIME', 'ACTIVE')
                """,
                coachId,
                accountId,
                DEFAULT_BRANCH_ID
        );
        return coachId;
    }

    private void assignCoach(UUID sessionId, UUID coachId, int expectedStatus)
            throws Exception {
        mockMvc.perform(put("/class-sessions/{id}/coach", sessionId)
                        .with(adminJwt())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"coachId":"%s"}
                                """.formatted(coachId)))
                .andExpect(status().is(expectedStatus));
    }

    private int publish(UUID scheduleWeekId, String key) throws Exception {
        return mockMvc.perform(post(
                                "/schedule-weeks/{id}/publish",
                                scheduleWeekId
                        )
                        .with(adminJwt())
                        .header("Idempotency-Key", key))
                .andReturn()
                .getResponse()
                .getStatus();
    }

    private String createSessionsBody(int classCount) {
        return """
                {
                  "startsAt": "2026-07-27T11:00:00Z",
                  "planCode": "GROUP_1_TO_5",
                  "planCapacity": 5,
                  "classCount": %d
                }
                """.formatted(classCount);
    }

    private int count(String sql) {
        return jdbcTemplate.queryForObject(sql, Integer.class);
    }

    private JsonNode body(MvcResult result) throws Exception {
        return objectMapper.readTree(result.getResponse().getContentAsByteArray());
    }

    private org.springframework.test.web.servlet.request.RequestPostProcessor adminJwt() {
        return jwt().jwt(token -> token.subject(OWNER_ADMIN_ID.toString()));
    }

    @TestConfiguration
    static class FixedClockConfig {

        @Bean
        @Primary
        Clock schedulingTestClock() {
            return Clock.fixed(
                    Instant.parse("2026-07-26T11:30:00Z"),
                    ZoneOffset.UTC
            );
        }
    }
}
