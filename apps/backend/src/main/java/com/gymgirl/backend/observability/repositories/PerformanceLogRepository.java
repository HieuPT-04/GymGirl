package com.gymgirl.backend.observability.repositories;


import com.gymgirl.backend.observability.entities.PerformanceLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.UUID;

public interface PerformanceLogRepository
        extends JpaRepository<PerformanceLog, UUID> {

    Page<PerformanceLog> findByDurationMsGreaterThanEqual(
            Long durationMs,
            Pageable pageable
    );

    Page<PerformanceLog> findBySeverity(
            String severity,
            Pageable pageable
    );
}