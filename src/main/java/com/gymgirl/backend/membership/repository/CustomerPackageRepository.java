package com.gymgirl.backend.membership.repository;

import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerPackageRepository
        extends JpaRepository<CustomerPackage, UUID> {

    @EntityGraph(attributePaths = {"payment", "measurements", "goal"})
    Optional<CustomerPackage> findByIdempotencyKey(String idempotencyKey);

    @EntityGraph(attributePaths = {"payment", "measurements", "goal"})
    List<CustomerPackage> findAllByCustomerIdOrderByCreatedAtDesc(UUID customerId);

    boolean existsByCustomerIdAndStatusIn(
            UUID customerId,
            Collection<CustomerPackageStatus> statuses
    );
}
