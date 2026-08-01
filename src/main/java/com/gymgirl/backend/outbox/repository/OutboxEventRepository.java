package com.gymgirl.backend.outbox.repository;

import com.gymgirl.backend.outbox.entity.OutboxEvent;
import jakarta.persistence.LockModeType;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface OutboxEventRepository extends JpaRepository<OutboxEvent, UUID> {

    boolean existsByEventKey(String eventKey);

    @Query(value = """
            SELECT *
            FROM outbox_events
            WHERE attempts < :maxAttempts
              AND (
                  (
                      status IN ('PENDING', 'FAILED')
                      AND available_at <= :now
                  )
                  OR (
                      status = 'PROCESSING'
                      AND processing_at <= :staleBefore
                  )
              )
            ORDER BY available_at, created_at
            LIMIT :batchSize
            FOR UPDATE SKIP LOCKED
            """, nativeQuery = true)
    List<OutboxEvent> findClaimable(
            @Param("now") Instant now,
            @Param("staleBefore") Instant staleBefore,
            @Param("maxAttempts") int maxAttempts,
            @Param("batchSize") int batchSize
    );

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select event from OutboxEvent event where event.id = :id")
    java.util.Optional<OutboxEvent> findByIdForUpdate(@Param("id") UUID id);
}
