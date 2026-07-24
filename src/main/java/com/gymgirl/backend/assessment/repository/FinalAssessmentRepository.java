package com.gymgirl.backend.assessment.repository;

import com.gymgirl.backend.assessment.entity.FinalAssessment;
import jakarta.persistence.LockModeType;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface FinalAssessmentRepository
        extends JpaRepository<FinalAssessment, UUID> {

    Optional<FinalAssessment> findByCustomerPackageId(UUID customerPackageId);

    boolean existsByCustomerPackageId(UUID customerPackageId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT assessment
            FROM FinalAssessment assessment
            WHERE assessment.customerPackageId = :customerPackageId
            """)
    Optional<FinalAssessment> findByCustomerPackageIdForUpdate(
            @Param("customerPackageId") UUID customerPackageId
    );
}
