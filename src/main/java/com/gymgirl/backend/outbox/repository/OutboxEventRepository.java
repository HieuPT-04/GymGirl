package com.gymgirl.backend.outbox.repository;

import com.gymgirl.backend.outbox.entity.OutboxEvent;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OutboxEventRepository extends JpaRepository<OutboxEvent, UUID> {
}
