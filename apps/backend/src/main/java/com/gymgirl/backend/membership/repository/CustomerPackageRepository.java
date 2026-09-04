package com.gymgirl.backend.membership.repository;

import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;

public interface CustomerPackageRepository
        extends JpaRepository<CustomerPackage, UUID> {

    @EntityGraph(attributePaths = {"payment", "measurements", "goal"})
    Optional<CustomerPackage> findByIdempotencyKey(String idempotencyKey);

    @EntityGraph(attributePaths = {"payment", "measurements", "goal"})
    List<CustomerPackage> findAllByCustomerIdOrderByCreatedAtDesc(UUID customerId);

    @EntityGraph(attributePaths = {"payment", "measurements", "goal"})
    List<CustomerPackage> findAllByBranchIdAndStatusOrderByUpdatedAtAsc(
            UUID branchId,
            CustomerPackageStatus status
    );

    @EntityGraph(attributePaths = {"payment", "measurements", "goal"})
    List<CustomerPackage> findAllByBranchIdOrderByUpdatedAtDesc(UUID branchId);

    boolean existsByCustomerIdAndStatusIn(
            UUID customerId,
            Collection<CustomerPackageStatus> statuses
    );

    @EntityGraph(attributePaths = {"payment", "measurements", "goal"})
    Optional<CustomerPackage> findFirstByCustomerIdAndStatusInOrderByUpdatedAtDesc(
            UUID customerId,
            Collection<CustomerPackageStatus> statuses
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT customerPackage
            FROM CustomerPackage customerPackage
            WHERE customerPackage.customerId = :customerId
              AND customerPackage.status = :status
            """)
    Optional<CustomerPackage> findCurrentForUpdate(
            @Param("customerId") UUID customerId,
            @Param("status") CustomerPackageStatus status
    );

    Optional<CustomerPackage> findByCustomerIdAndStatus(
            UUID customerId,
            CustomerPackageStatus status
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT customerPackage
            FROM CustomerPackage customerPackage
            WHERE customerPackage.id = :id
            """)
    Optional<CustomerPackage> findByIdForUpdate(@Param("id") UUID id);
}
