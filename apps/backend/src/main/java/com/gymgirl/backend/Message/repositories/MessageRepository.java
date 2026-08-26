package com.gymgirl.backend.Message.repositories;

import com.gymgirl.backend.Message.entities.Message;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MessageRepository extends JpaRepository<Message, UUID> {

    List<Message> findByRoomIdOrderByCreatedAtAsc(UUID roomId);
}