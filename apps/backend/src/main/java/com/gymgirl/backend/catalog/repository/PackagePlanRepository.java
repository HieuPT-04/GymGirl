package com.gymgirl.backend.catalog.repository;

import com.gymgirl.backend.catalog.entity.PackagePlan;
import com.gymgirl.backend.catalog.model.PackagePlanStatus;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PackagePlanRepository extends JpaRepository<PackagePlan, UUID> {

    List<PackagePlan> findAllByOrderByDisplayOrderAsc();

    List<PackagePlan> findAllByStatusOrderByDisplayOrderAsc(PackagePlanStatus status);

    Optional<PackagePlan> findByIdAndStatus(UUID id, PackagePlanStatus status);

    Optional<PackagePlan> findByCodeAndStatus(String code, PackagePlanStatus status);

    boolean existsByCodeAndIdNot(String code, UUID id);

    boolean existsByCode(String code);
}
