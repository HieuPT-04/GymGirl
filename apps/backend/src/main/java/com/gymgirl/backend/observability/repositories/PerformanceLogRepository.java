package com.gymgirl.backend.observability.repositories;


import com.gymgirl.backend.observability.entities.PerformanceLog;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    @Query("""
            select log from PerformanceLog log
            where log.durationMs >= :minDurationMs
              and (:severity is null or log.severity = :severity)
              and (
                :search is null
                or lower(log.className) like lower(concat('%', :search, '%'))
                or lower(log.methodName) like lower(concat('%', :search, '%'))
              )
            """)
    Page<PerformanceLog> search(
            @Param("minDurationMs") Long minDurationMs,
            @Param("severity") String severity,
            @Param("search") String search,
            Pageable pageable
    );
}
