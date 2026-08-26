package com.gymgirl.backend.Message.repositories;

import com.gymgirl.backend.Message.entities.MessageRead;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MessageReadRepository
        extends JpaRepository<MessageRead, UUID> {

    boolean existsByMessageIdAndUserId(
            UUID messageId,
            UUID userId
    );

    List<MessageRead> findByMessageId(UUID messageId);
}