package com.gymgirl.backend.retention.repository;

import com.gymgirl.backend.retention.entity.CustomerFollowUp;
import java.util.Collection;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CustomerFollowUpRepository extends JpaRepository<CustomerFollowUp, UUID> {

    List<CustomerFollowUp> findAllByRetentionCaseIdOrderByCreatedAtDesc(UUID retentionCaseId);

    List<CustomerFollowUp> findAllByRetentionCaseIdIn(Collection<UUID> retentionCaseIds);
}
