package com.gymgirl.backend.access;

import com.gymgirl.backend.access.model.PermissionCode;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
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

import static org.assertj.core.api.Assertions.assertThatNoException;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("dev")
@Testcontainers
class AccessControlIntegrationTest {

    private static final UUID DEFAULT_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000001");
    private static final UUID OWNER_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000301");
    private static final UUID RESTRICTED_ADMIN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000401");
    private static final UUID OTHER_BRANCH_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000402");
    private static final UUID USER_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000403");
    private static final UUID TRAINER_ID =
            UUID.fromString("00000000-0000-0000-0000-000000000404");

    @Container
    static final PostgreSQLContainer<?> POSTGRES =
            new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    AccessControlService accessControlService;

    @Autowired
    JdbcTemplate jdbcTemplate;

    @DynamicPropertySource
    static void configureDatabase(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
    }

    @BeforeEach
    void createRestrictedAdminAndSecondBranch() {
        jdbcTemplate.update(
                """
                INSERT INTO user_accounts (id, normalized_phone, status)
                VALUES (?, '0900000401', 'ACTIVE')
                ON CONFLICT (id) DO NOTHING
                """,
                RESTRICTED_ADMIN_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO user_roles (user_id, role_id)
                SELECT ?, id FROM roles WHERE code = 'ADMIN'
                ON CONFLICT DO NOTHING
                """,
                RESTRICTED_ADMIN_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO gym_branches (id, code, name, status)
                VALUES (?, 'OTHER', 'Chi nhánh khác', 'ACTIVE')
                ON CONFLICT (id) DO NOTHING
                """,
                OTHER_BRANCH_ID
        );
        jdbcTemplate.update(
                """
                INSERT INTO admin_branch_access (admin_id, branch_id)
                VALUES (?, ?)
                ON CONFLICT DO NOTHING
                """,
                RESTRICTED_ADMIN_ID,
                DEFAULT_BRANCH_ID
        );
        createAccountWithRole(USER_ID, "0900000403", RoleCode.USER);
        createAccountWithRole(TRAINER_ID, "0900000404", RoleCode.PT);
    }

    @Test
    void ownerAdminWithGlobalPermissionCanAccessEveryActiveBranch() {
        assertThatNoException().isThrownBy(() ->
                accessControlService.requireAdminBranchAccess(
                        OWNER_ADMIN_ID,
                        OTHER_BRANCH_ID
                )
        );
        assertThatNoException().isThrownBy(() ->
                accessControlService.requirePermission(
                        OWNER_ADMIN_ID,
                        PermissionCode.MANAGE_ADMINS
                )
        );
    }

    @Test
    void restrictedAdminCanOnlyAccessAssignedBranch() {
        assertThatNoException().isThrownBy(() ->
                accessControlService.requireAdminBranchAccess(
                        RESTRICTED_ADMIN_ID,
                        DEFAULT_BRANCH_ID
                )
        );
        assertDenied(() ->
                accessControlService.requireAdminBranchAccess(
                        RESTRICTED_ADMIN_ID,
                        OTHER_BRANCH_ID
                )
        );
        assertDenied(() ->
                accessControlService.requirePermission(
                        RESTRICTED_ADMIN_ID,
                        PermissionCode.MANAGE_ADMINS
                )
        );
    }

    @Test
    void userAndTrainerScopesRejectOtherOwners() {
        assertThatNoException().isThrownBy(() ->
                accessControlService.requireUserSelf(USER_ID, USER_ID)
        );
        assertDenied(() ->
                accessControlService.requireUserSelf(USER_ID, OWNER_ADMIN_ID)
        );

        assertThatNoException().isThrownBy(() ->
                accessControlService.requireAssignedTrainer(TRAINER_ID, TRAINER_ID)
        );
        assertDenied(() ->
                accessControlService.requireAssignedTrainer(TRAINER_ID, OWNER_ADMIN_ID)
        );
    }

    private void createAccountWithRole(UUID accountId, String phone, RoleCode role) {
        jdbcTemplate.update(
                """
                INSERT INTO user_accounts (id, normalized_phone, status)
                VALUES (?, ?, 'ACTIVE')
                ON CONFLICT (id) DO NOTHING
                """,
                accountId,
                phone
        );
        jdbcTemplate.update(
                """
                INSERT INTO user_roles (user_id, role_id)
                SELECT ?, id FROM roles WHERE code = ?
                ON CONFLICT DO NOTHING
                """,
                accountId,
                role.name()
        );
    }

    private void assertDenied(Runnable action) {
        assertThatThrownBy(action::run)
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.ACCESS_DENIED);
    }
}
