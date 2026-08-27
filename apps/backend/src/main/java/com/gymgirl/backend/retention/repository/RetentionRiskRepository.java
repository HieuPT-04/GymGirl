package com.gymgirl.backend.retention.repository;

import com.gymgirl.backend.retention.entity.RetentionRisk;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface RetentionRiskRepository extends JpaRepository<RetentionRisk, UUID> {

    List<RetentionRisk> findAllByRetentionCaseIdIn(Collection<UUID> retentionCaseIds);

    void deleteAllByRetentionCaseId(UUID retentionCaseId);
}
