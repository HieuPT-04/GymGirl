package com.gymgirl.backend.room.repositories;

import com.gymgirl.backend.room.entities.DirectChatInvite;
import com.gymgirl.backend.room.enums.RoomInviteStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface DirectChatInviteRepository extends JpaRepository<DirectChatInvite, UUID> {

    boolean existsByInviterIdAndInvitedUserIdAndStatus(
            UUID inviterId,
            UUID invitedUserId,
            RoomInviteStatus status
    );

    boolean existsByInvitedUserIdAndInviterIdAndStatus(
            UUID invitedUserId,
            UUID inviterId,
            RoomInviteStatus status
    );

    List<DirectChatInvite> findByInvitedUserIdAndStatusOrderByCreatedAtDesc(
            UUID invitedUserId,
            RoomInviteStatus status
    );
}
