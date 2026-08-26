package com.gymgirl.backend.room.repositories;

import com.gymgirl.backend.room.entities.Room;
import com.gymgirl.backend.room.entities.RoomMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoomMemberRepository
        extends JpaRepository<RoomMember, UUID> {

    List<RoomMember> findByUserId(UUID userId);

    List<RoomMember> findByRoomId(UUID roomId);

    Optional<RoomMember> findByRoomIdAndUserId(
            UUID roomId,
            UUID userId
    );

    boolean existsByRoomIdAndUserId(
            UUID roomId,
            UUID userId
    );
    @Query("""
    SELECT rm.roomId
    FROM RoomMember rm
    WHERE rm.userId IN (:userA, :userB)
    GROUP BY rm.roomId
    HAVING COUNT(DISTINCT rm.userId) = 2
""")
    List<UUID> findCommonRoomIds(
            @Param("userA") UUID userA,
            @Param("userB") UUID userB
    );
}