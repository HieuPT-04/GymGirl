package com.gymgirl.backend.config;

import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.ResultSet;
import java.sql.Statement;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
class SystemReferenceDataMigrationIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Test
    void commonMigrationsCreateReferenceDataWithoutDevelopmentAccounts()
            throws Exception {
        Flyway.configure()
                .dataSource(
                        POSTGRES.getJdbcUrl(),
                        POSTGRES.getUsername(),
                        POSTGRES.getPassword()
                )
                .locations("classpath:db/migration")
                .load()
                .migrate();

        try (Connection connection = DriverManager.getConnection(
                POSTGRES.getJdbcUrl(),
                POSTGRES.getUsername(),
                POSTGRES.getPassword()
        )) {
            assertThat(count(connection, "roles")).isEqualTo(3);
            assertThat(count(connection, "permissions")).isEqualTo(3);
            assertThat(count(connection, "package_plans")).isEqualTo(3);
            assertThat(count(connection, "schedule_weeks")).isZero();
            assertThat(count(connection, "bookings")).isZero();
            assertThat(count(connection, "gym_branches")).isZero();
            assertThat(count(connection, "user_accounts")).isZero();
        }
    }

    private int count(Connection connection, String table) throws Exception {
        try (Statement statement = connection.createStatement();
             ResultSet resultSet = statement.executeQuery(
                     "SELECT COUNT(*) FROM " + table
             )) {
            resultSet.next();
            return resultSet.getInt(1);
        }
    }
}
