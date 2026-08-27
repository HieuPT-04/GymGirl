package com.gymgirl.backend.branch.repository;

import com.gymgirl.backend.branch.entity.BranchOperationSettings;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BranchOperationSettingsRepository extends JpaRepository<BranchOperationSettings, UUID> {
}
