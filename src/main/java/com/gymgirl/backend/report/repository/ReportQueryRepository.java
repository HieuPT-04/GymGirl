package com.gymgirl.backend.report.repository;

import com.gymgirl.backend.report.dto.response.CoachDailyLoadResponse;
import com.gymgirl.backend.report.dto.response.CustomerMetrics;
import com.gymgirl.backend.report.dto.response.PackageMetrics;
import com.gymgirl.backend.report.dto.response.ReportSourceRow;
import com.gymgirl.backend.report.dto.response.RevenueMetrics;
import com.gymgirl.backend.report.model.ReportFilter;
import com.gymgirl.backend.report.model.ReportSource;
import java.sql.Timestamp;
import java.sql.Types;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

@Repository
@RequiredArgsConstructor
public class ReportQueryRepository {

    private final JdbcClient jdbcClient;

    public RevenueMetrics revenue(ReportFilter filter) {
        Map<String, Object> row = query(filter, """
                SELECT
                    COALESCE(SUM(payment.amount_vnd), 0) AS total,
                    COALESCE(SUM(payment.amount_vnd)
                        FILTER (WHERE payment.payment_method = 'CASH'), 0) AS cash,
                    COALESCE(SUM(payment.amount_vnd)
                        FILTER (WHERE payment.payment_method = 'BANK_TRANSFER'), 0)
                        AS bank,
                    COUNT(*) AS payment_count,
                    COUNT(DISTINCT payment.customer_package_id) AS package_count
                FROM payments payment
                JOIN customer_packages package
                    ON package.id = payment.customer_package_id
                WHERE payment.branch_id = :branchId
                  AND payment.paid_at >= :fromInclusive
                  AND payment.paid_at < :toExclusive
                  AND (CAST(:planCode AS VARCHAR) IS NULL
                       OR package.plan_code = :planCode)
                  AND (
                      CAST(:coachId AS UUID) IS NULL
                      OR EXISTS (
                          SELECT 1
                          FROM bookings booking
                          JOIN class_sessions session
                              ON session.id = booking.class_session_id
                          WHERE booking.customer_package_id = package.id
                            AND session.coach_id = :coachId
                      )
                  )
                """);
        return new RevenueMetrics(
                number(row, "total"),
                number(row, "cash"),
                number(row, "bank"),
                number(row, "payment_count"),
                number(row, "package_count")
        );
    }

    public long[] operations(ReportFilter filter) {
        Map<String, Object> sessions = query(filter, """
                SELECT
                    COUNT(*) AS opened,
                    COUNT(*) FILTER (WHERE status = 'CLOSED') AS closed,
                    COALESCE(SUM(capacity), 0) AS capacity
                FROM class_sessions
                WHERE branch_id = :branchId
                  AND starts_at >= :fromInclusive
                  AND starts_at < :toExclusive
                  AND (CAST(:coachId AS UUID) IS NULL
                       OR coach_id = :coachId)
                  AND (CAST(:planCode AS VARCHAR) IS NULL
                       OR plan_code = :planCode)
                """);
        Map<String, Object> bookings = query(filter, """
                SELECT
                    COUNT(*) FILTER (
                        WHERE booking.status IN (
                            'ASSIGNED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'
                        )
                    ) AS occupied,
                    COUNT(*) FILTER (
                        WHERE booking.status IN ('CHECKED_IN', 'COMPLETED')
                    )
                        AS checked_in,
                    COUNT(*) FILTER (WHERE booking.status = 'COMPLETED')
                        AS completed,
                    COUNT(*) FILTER (WHERE booking.status = 'NO_SHOW')
                        AS no_show,
                    COUNT(*) FILTER (WHERE booking.status = 'CANCELLED')
                        AS cancelled
                FROM bookings booking
                LEFT JOIN class_sessions session
                    ON session.id = booking.class_session_id
                WHERE booking.branch_id = :branchId
                  AND booking.starts_at >= :fromInclusive
                  AND booking.starts_at < :toExclusive
                  AND (CAST(:coachId AS UUID) IS NULL
                       OR session.coach_id = :coachId)
                  AND (CAST(:planCode AS VARCHAR) IS NULL
                       OR booking.plan_code = :planCode)
                """);
        return new long[]{
                number(sessions, "opened"),
                number(sessions, "closed"),
                number(sessions, "capacity"),
                number(bookings, "occupied"),
                number(bookings, "checked_in"),
                number(bookings, "completed"),
                number(bookings, "no_show"),
                number(bookings, "cancelled")
        };
    }

    public PackageMetrics packages(ReportFilter filter) {
        Map<String, Object> row = query(filter, """
                SELECT
                    COUNT(*) FILTER (WHERE package.status = 'ACTIVE') AS active,
                    COUNT(*) FILTER (WHERE package.status = 'PAUSED') AS paused,
                    COUNT(*) FILTER (
                        WHERE package.status = 'AWAITING_ASSESSMENT'
                    ) AS awaiting,
                    COUNT(*) FILTER (WHERE package.status = 'COMPLETED')
                        AS completed,
                    COUNT(*) FILTER (WHERE package.status = 'CANCELLED')
                        AS cancelled
                FROM customer_packages package
                WHERE package.branch_id = :branchId
                  AND package.created_at >= :fromInclusive
                  AND package.created_at < :toExclusive
                  AND (CAST(:planCode AS VARCHAR) IS NULL
                       OR package.plan_code = :planCode)
                  AND (
                      CAST(:coachId AS UUID) IS NULL
                      OR EXISTS (
                          SELECT 1
                          FROM bookings booking
                          JOIN class_sessions session
                              ON session.id = booking.class_session_id
                          WHERE booking.customer_package_id = package.id
                            AND session.coach_id = :coachId
                      )
                  )
                """);
        return new PackageMetrics(
                number(row, "active"),
                number(row, "paused"),
                number(row, "awaiting"),
                number(row, "completed"),
                number(row, "cancelled")
        );
    }

    public CustomerMetrics customers(ReportFilter filter) {
        Map<String, Object> row = query(filter, """
                SELECT
                    (
                        SELECT COUNT(*)
                        FROM customers customer
                        WHERE customer.home_branch_id = :branchId
                          AND customer.created_at >= :fromInclusive
                          AND customer.created_at < :toExclusive
                          AND (
                              CAST(:planCode AS VARCHAR) IS NULL
                              OR EXISTS (
                                  SELECT 1
                                  FROM customer_packages package
                                  WHERE package.customer_id = customer.id
                                    AND package.plan_code = :planCode
                              )
                          )
                          AND (
                              CAST(:coachId AS UUID) IS NULL
                              OR EXISTS (
                                  SELECT 1
                                  FROM bookings booking
                                  JOIN class_sessions session
                                      ON session.id = booking.class_session_id
                                  WHERE booking.customer_id = customer.id
                                    AND booking.starts_at >= :fromInclusive
                                    AND booking.starts_at < :toExclusive
                                    AND session.coach_id = :coachId
                              )
                          )
                    ) AS new_customers,
                    (
                        SELECT COUNT(DISTINCT package.customer_id)
                        FROM customer_packages package
                        WHERE package.branch_id = :branchId
                          AND package.created_at >= :fromInclusive
                          AND package.created_at < :toExclusive
                          AND (CAST(:planCode AS VARCHAR) IS NULL
                               OR package.plan_code = :planCode)
                          AND (CAST(:coachId AS UUID) IS NULL OR EXISTS (
                              SELECT 1
                              FROM bookings booking
                              JOIN class_sessions session
                                  ON session.id = booking.class_session_id
                              WHERE booking.customer_package_id = package.id
                                AND session.coach_id = :coachId
                          ))
                          AND (
                            SELECT COUNT(*)
                            FROM customer_packages history
                            WHERE history.customer_id = package.customer_id
                          ) > 1
                    ) AS repurchased,
                    (
                        SELECT COUNT(DISTINCT package.customer_id)
                        FROM customer_packages package
                        WHERE package.branch_id = :branchId
                          AND package.status = 'COMPLETED'
                          AND package.updated_at >= :fromInclusive
                          AND package.updated_at < :toExclusive
                          AND (CAST(:planCode AS VARCHAR) IS NULL
                               OR package.plan_code = :planCode)
                          AND (CAST(:coachId AS UUID) IS NULL OR EXISTS (
                              SELECT 1
                              FROM bookings booking
                              JOIN class_sessions session
                                  ON session.id = booking.class_session_id
                              WHERE booking.customer_package_id = package.id
                                AND session.coach_id = :coachId
                          ))
                    ) AS completed_customers,
                    (
                        SELECT COUNT(DISTINCT booking.customer_id)
                        FROM bookings booking
                        LEFT JOIN class_sessions session
                            ON session.id = booking.class_session_id
                        WHERE booking.branch_id = :branchId
                          AND booking.status = 'NO_SHOW'
                          AND booking.starts_at >= :fromInclusive
                          AND booking.starts_at < :toExclusive
                          AND (CAST(:planCode AS VARCHAR) IS NULL
                               OR booking.plan_code = :planCode)
                          AND (CAST(:coachId AS UUID) IS NULL
                               OR session.coach_id = :coachId)
                    ) AS no_show_customers
                """);
        return new CustomerMetrics(
                number(row, "new_customers"),
                number(row, "repurchased"),
                number(row, "completed_customers"),
                number(row, "no_show_customers")
        );
    }

    public List<CoachDailyLoadResponse> coachDailyLoad(ReportFilter filter) {
        return statement(filter, """
                SELECT
                    (session.starts_at AT TIME ZONE 'Asia/Ho_Chi_Minh')::date
                        AS training_date,
                    coach.id AS coach_id,
                    coach.full_name AS coach_name,
                    COUNT(DISTINCT session.id) AS class_count,
                    COUNT(DISTINCT booking.customer_id) FILTER (
                        WHERE booking.status IN (
                            'ASSIGNED', 'CHECKED_IN', 'COMPLETED', 'NO_SHOW'
                        )
                    ) AS customer_count
                FROM class_sessions session
                JOIN coaches coach ON coach.id = session.coach_id
                LEFT JOIN bookings booking
                    ON booking.class_session_id = session.id
                WHERE session.branch_id = :branchId
                  AND session.starts_at >= :fromInclusive
                  AND session.starts_at < :toExclusive
                  AND (CAST(:coachId AS UUID) IS NULL
                       OR session.coach_id = :coachId)
                  AND (CAST(:planCode AS VARCHAR) IS NULL
                       OR session.plan_code = :planCode)
                GROUP BY training_date, coach.id, coach.full_name
                ORDER BY training_date, coach.full_name
                """)
                .query((resultSet, rowNum) -> new CoachDailyLoadResponse(
                        resultSet.getDate("training_date").toLocalDate(),
                        resultSet.getObject("coach_id", UUID.class),
                        resultSet.getString("coach_name"),
                        resultSet.getLong("class_count"),
                        resultSet.getLong("customer_count")
                ))
                .list();
    }

    public long packageRevenue(ReportFilter filter) {
        return number(query(filter, """
                SELECT COALESCE(SUM(package.price_vnd), 0) AS total
                FROM customer_packages package
                JOIN payments payment
                    ON payment.customer_package_id = package.id
                WHERE package.branch_id = :branchId
                  AND payment.paid_at >= :fromInclusive
                  AND payment.paid_at < :toExclusive
                  AND (CAST(:planCode AS VARCHAR) IS NULL
                       OR package.plan_code = :planCode)
                  AND (
                      CAST(:coachId AS UUID) IS NULL
                      OR EXISTS (
                          SELECT 1
                          FROM bookings booking
                          JOIN class_sessions session
                              ON session.id = booking.class_session_id
                          WHERE booking.customer_package_id = package.id
                            AND session.coach_id = :coachId
                      )
                  )
                """), "total");
    }

    public long[] progressCounts(ReportFilter filter) {
        Map<String, Object> row = query(filter, """
                SELECT
                    COUNT(DISTINCT booking.id) FILTER (
                        WHERE booking.status = 'COMPLETED'
                    ) AS completed,
                    COUNT(DISTINCT ledger.id) FILTER (
                        WHERE ledger.status = 'APPLIED'
                    ) AS applied
                FROM bookings booking
                LEFT JOIN class_sessions session
                    ON session.id = booking.class_session_id
                LEFT JOIN session_ledgers ledger
                    ON ledger.booking_id = booking.id
                WHERE booking.branch_id = :branchId
                  AND booking.starts_at >= :fromInclusive
                  AND booking.starts_at < :toExclusive
                  AND (CAST(:coachId AS UUID) IS NULL
                       OR session.coach_id = :coachId)
                  AND (CAST(:planCode AS VARCHAR) IS NULL
                       OR booking.plan_code = :planCode)
                """);
        return new long[]{
                number(row, "completed"),
                number(row, "applied")
        };
    }

    public List<ReportSourceRow> sourceRows(
            ReportFilter filter,
            ReportSource source,
            int limit
    ) {
        String sql = switch (source) {
            case PAYMENT -> """
                    SELECT payment.id, payment.paid_at AS occurred_at,
                           payment.status, payment.amount_vnd,
                           payment.customer_package_id AS reference_id
                    FROM payments payment
                    JOIN customer_packages package
                        ON package.id = payment.customer_package_id
                    WHERE payment.branch_id = :branchId
                      AND payment.paid_at >= :fromInclusive
                      AND payment.paid_at < :toExclusive
                      AND (CAST(:planCode AS VARCHAR) IS NULL
                           OR package.plan_code = :planCode)
                      AND (CAST(:coachId AS UUID) IS NULL OR EXISTS (
                          SELECT 1 FROM bookings booking
                          JOIN class_sessions session
                              ON session.id = booking.class_session_id
                          WHERE booking.customer_package_id = package.id
                            AND session.coach_id = :coachId
                      ))
                    """;
            case CLASS_SESSION -> """
                    SELECT session.id, session.starts_at AS occurred_at,
                           session.status, NULL::bigint AS amount_vnd,
                           session.coach_id AS reference_id
                    FROM class_sessions session
                    WHERE session.branch_id = :branchId
                      AND session.starts_at >= :fromInclusive
                      AND session.starts_at < :toExclusive
                      AND (CAST(:planCode AS VARCHAR) IS NULL
                           OR session.plan_code = :planCode)
                      AND (CAST(:coachId AS UUID) IS NULL
                           OR session.coach_id = :coachId)
                    """;
            case BOOKING -> """
                    SELECT booking.id, booking.starts_at AS occurred_at,
                           booking.status, NULL::bigint AS amount_vnd,
                           booking.customer_package_id AS reference_id
                    FROM bookings booking
                    LEFT JOIN class_sessions session
                        ON session.id = booking.class_session_id
                    WHERE booking.branch_id = :branchId
                      AND booking.starts_at >= :fromInclusive
                      AND booking.starts_at < :toExclusive
                      AND (CAST(:planCode AS VARCHAR) IS NULL
                           OR booking.plan_code = :planCode)
                      AND (CAST(:coachId AS UUID) IS NULL
                           OR session.coach_id = :coachId)
                    """;
            case CUSTOMER_PACKAGE -> """
                    SELECT package.id, package.created_at AS occurred_at,
                           package.status, package.price_vnd AS amount_vnd,
                           package.customer_id AS reference_id
                    FROM customer_packages package
                    WHERE package.branch_id = :branchId
                      AND package.created_at >= :fromInclusive
                      AND package.created_at < :toExclusive
                      AND (CAST(:planCode AS VARCHAR) IS NULL
                           OR package.plan_code = :planCode)
                      AND (CAST(:coachId AS UUID) IS NULL OR EXISTS (
                          SELECT 1 FROM bookings booking
                          JOIN class_sessions session
                              ON session.id = booking.class_session_id
                          WHERE booking.customer_package_id = package.id
                            AND session.coach_id = :coachId
                      ))
                    """;
            case SESSION_LEDGER -> """
                    SELECT ledger.id, ledger.applied_at AS occurred_at,
                           ledger.status, NULL::bigint AS amount_vnd,
                           ledger.booking_id AS reference_id
                    FROM session_ledgers ledger
                    JOIN bookings booking ON booking.id = ledger.booking_id
                    LEFT JOIN class_sessions session
                        ON session.id = booking.class_session_id
                    WHERE booking.branch_id = :branchId
                      AND booking.starts_at >= :fromInclusive
                      AND booking.starts_at < :toExclusive
                      AND (CAST(:planCode AS VARCHAR) IS NULL
                           OR booking.plan_code = :planCode)
                      AND (CAST(:coachId AS UUID) IS NULL
                           OR session.coach_id = :coachId)
                    """;
        };
        return statement(filter, sql + " ORDER BY occurred_at DESC LIMIT :limit")
                .param("limit", limit)
                .query((resultSet, rowNum) -> new ReportSourceRow(
                        source,
                        resultSet.getObject("id", UUID.class),
                        resultSet.getTimestamp("occurred_at").toInstant(),
                        resultSet.getString("status"),
                        resultSet.getObject("amount_vnd", Long.class),
                        resultSet.getObject("reference_id", UUID.class)
                ))
                .list();
    }

    private Map<String, Object> query(ReportFilter filter, String sql) {
        return statement(filter, sql).query().singleRow();
    }

    private JdbcClient.StatementSpec statement(
            ReportFilter filter,
            String sql
    ) {
        return jdbcClient.sql(sql)
                .param("branchId", filter.branchId())
                .param("fromInclusive", Timestamp.from(filter.fromInclusive()))
                .param("toExclusive", Timestamp.from(filter.toExclusive()))
                .param("coachId", filter.coachId(), Types.OTHER)
                .param("planCode", filter.planCode(), Types.VARCHAR);
    }

    private long number(Map<String, Object> row, String key) {
        return ((Number) row.get(key)).longValue();
    }
}
