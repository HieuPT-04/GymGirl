package com.gymgirl.backend.customer.repository;

import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.model.CustomerStatus;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface CustomerRepository extends JpaRepository<Customer, UUID> {

    @Override
    @EntityGraph(attributePaths = {"userAccount", "healthProfile"})
    Optional<Customer> findById(UUID id);

    @EntityGraph(attributePaths = {"userAccount", "healthProfile"})
    @Query("""
            SELECT customer
            FROM Customer customer
            WHERE customer.homeBranchId = :branchId
              AND (:status IS NULL OR customer.status = :status)
              AND (
                    :query IS NULL
                    OR LOWER(customer.fullName) LIKE LOWER(CONCAT('%', :query, '%'))
                    OR customer.userAccount.normalizedPhone LIKE CONCAT('%', :query, '%')
              )
            """)
    Page<Customer> search(
            @Param("branchId") UUID branchId,
            @Param("query") String query,
            @Param("status") CustomerStatus status,
            Pageable pageable
    );
}
