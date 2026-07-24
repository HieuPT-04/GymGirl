package com.gymgirl.backend.coach.repository;

import com.gymgirl.backend.coach.entity.Coach;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CoachRepository extends JpaRepository<Coach, UUID> {

    @Override
    @EntityGraph(attributePaths = "userAccount")
    Optional<Coach> findById(UUID id);

    @EntityGraph(attributePaths = "userAccount")
    Optional<Coach> findByUserAccountId(UUID userAccountId);

    @EntityGraph(attributePaths = "userAccount")
    List<Coach> findAllByBranchIdOrderByFullNameAsc(UUID branchId);
}
