package com.gymgirl.backend.retention.repository;

import com.gymgirl.backend.retention.entity.RetentionCase;
import com.gymgirl.backend.retention.model.RetentionCaseStatus;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RetentionCaseRepository extends JpaRepository<RetentionCase, UUID> {

    Optional<RetentionCase> findByCustomerIdAndCustomerPackageIdAndStatusIn(
            UUID customerId,
            UUID customerPackageId,
            Collection<RetentionCaseStatus> statuses
    );

    long countByStatus(RetentionCaseStatus status);
}
