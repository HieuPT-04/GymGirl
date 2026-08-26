package com.gymgirl.backend.Message.repositories;

import com.gymgirl.backend.Message.entities.MessageReaction;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MessageReactionRepository
        extends JpaRepository<MessageReaction, UUID> {

    List<MessageReaction> findByMessageId(UUID messageId);

    Optional<MessageReaction> findByMessageIdAndUserIdAndReaction(
            UUID messageId,
            UUID userId,
            String reaction
    );
}