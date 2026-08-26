package com.gymgirl.backend.room.entities;

import com.gymgirl.backend.room.enums.RoomInviteStatus;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "room_invites")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class RoomInvite {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "room_id", nullable = false)
    private UUID roomId;

    @Column(name = "inviter_id", nullable = false)
    private UUID inviterId;

    @Column(name = "invited_user_id", nullable = false)
    private UUID invitedUserId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private RoomInviteStatus status;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "responded_at")
    private LocalDateTime respondedAt;

    @PrePersist
    public void prePersist() {
        if (status == null) {
            status = RoomInviteStatus.PENDING;
        }

        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}