package com.gymgirl.backend.observability.services;

import com.gymgirl.backend.observability.entities.PerformanceLog;
import com.gymgirl.backend.observability.repositories.PerformanceLogRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
@RequiredArgsConstructor
public class PerformanceLogService {

    private final PerformanceLogRepository repository;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void save(
            String className,
            String methodName,
            long durationMs
    ) {
        String severity;

        if (durationMs >= 2000) {
            severity = "CRITICAL";
        } else if (durationMs >= 1000) {
            severity = "WARNING";
        } else {
            severity = "SLOW";
        }

        PerformanceLog performanceLog = PerformanceLog.builder()
                .className(className)
                .methodName(methodName)
                .durationMs(durationMs)
                .severity(severity)
                .createdAt(LocalDateTime.now())
                .build();

        repository.save(performanceLog);
    }
    @Transactional(readOnly = true)
    public Page<PerformanceLog> getSlowMethods(
            long minDurationMs,
            Pageable pageable
    ) {
        return repository.findByDurationMsGreaterThanEqual(
                minDurationMs,
                pageable
        );
    }

    @Transactional(readOnly = true)
    public Page<PerformanceLog> getBySeverity(
            String severity,
            Pageable pageable
    ) {
        return repository.findBySeverity(
                severity,
                pageable
        );
    }

}