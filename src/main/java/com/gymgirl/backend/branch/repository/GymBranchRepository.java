package com.gymgirl.backend.branch.repository;

import com.gymgirl.backend.branch.entity.GymBranch;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface GymBranchRepository extends JpaRepository<GymBranch, UUID> {

    boolean existsByCodeIgnoreCase(String code);

    List<GymBranch> findAllByOrderByNameAsc();
}
