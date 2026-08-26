package com.gymgirl.backend.room.repositories;

import com.gymgirl.backend.room.entities.RoomInvite;
import com.gymgirl.backend.room.enums.RoomInviteStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RoomInviteRepository extends JpaRepository<RoomInvite, UUID> {

    boolean existsByRoomIdAndInvitedUserIdAndStatus(
            UUID roomId,
            UUID invitedUserId,
            RoomInviteStatus status
    );

    List<RoomInvite> findByInvitedUserIdAndStatus(
            UUID invitedUserId,
            RoomInviteStatus status
    );
}