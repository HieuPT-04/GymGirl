package com.gymgirl.backend.Message.repositories;

import com.gymgirl.backend.Message.entities.Message;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MessageRepository extends JpaRepository<Message, UUID> {

    List<Message> findByRoomIdOrderByCreatedAtAsc(UUID roomId);

    Page<Message> findByRoomId(UUID roomId, Pageable pageable);

    @Query("""
            SELECT m
            FROM Message m
            WHERE m.roomId = :roomId
            ORDER BY m.createdAt DESC, m.id DESC
            """)
    List<Message> findRecentMessages(
            @Param("roomId") UUID roomId,
            Pageable pageable
    );

    @Query("""
            SELECT COUNT(m)
            FROM Message m
            WHERE m.roomId = :roomId
              AND m.senderId <> :userId
              AND NOT EXISTS (
                SELECT 1
                FROM MessageRead mr
                WHERE mr.messageId = m.id
                  AND mr.userId = :userId
              )
            """)
    long countUnreadIncomingMessages(
            @Param("roomId") UUID roomId,
            @Param("userId") UUID userId
    );

    @Query("""
            SELECT m
            FROM Message m
            WHERE m.roomId = :roomId
              AND m.senderId <> :userId
              AND NOT EXISTS (
                SELECT 1
                FROM MessageRead mr
                WHERE mr.messageId = m.id
                  AND mr.userId = :userId
              )
            """)
    List<Message> findUnreadIncomingMessages(
            @Param("roomId") UUID roomId,
            @Param("userId") UUID userId
    );
}
