package com.gymgirl.backend.room.services;

import com.gymgirl.backend.auth.dto.response.UserSummaryResponse;
import com.gymgirl.backend.auth.service.UserLookupService;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.dto.DirectChatInviteAcceptResponse;
import com.gymgirl.backend.room.dto.DirectChatInviteResponse;
import com.gymgirl.backend.room.entities.DirectChatInvite;
import com.gymgirl.backend.room.entities.Room;
import com.gymgirl.backend.room.enums.RoomInviteStatus;
import com.gymgirl.backend.room.repositories.DirectChatInviteRepository;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class DirectChatInviteService {

    private final DirectChatInviteRepository directChatInviteRepository;
    private final RoomService roomService;
    private final UserLookupService userLookupService;

    @Transactional
    public DirectChatInviteResponse create(UUID inviterId, UUID invitedUserId) {
        if (inviterId.equals(invitedUserId)) {
            throw new AppException(ErrorCode.INVALID_REQUEST);
        }
        if (directChatInviteRepository.existsByInviterIdAndInvitedUserIdAndStatus(
                inviterId,
                invitedUserId,
                RoomInviteStatus.PENDING
        ) || directChatInviteRepository.existsByInvitedUserIdAndInviterIdAndStatus(
                inviterId,
                invitedUserId,
                RoomInviteStatus.PENDING
        )) {
            throw new AppException(ErrorCode.ROOM_INVITE_ALREADY_EXISTS);
        }

        DirectChatInvite invite = directChatInviteRepository.save(
                DirectChatInvite.builder()
                        .inviterId(inviterId)
                        .invitedUserId(invitedUserId)
                        .status(RoomInviteStatus.PENDING)
                        .createdAt(LocalDateTime.now())
                        .build()
        );

        return toResponse(invite);
    }

    public List<DirectChatInviteResponse> pendingFor(UUID userId) {
        return directChatInviteRepository
                .findByInvitedUserIdAndStatusOrderByCreatedAtDesc(userId, RoomInviteStatus.PENDING)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public DirectChatInviteAcceptResponse accept(UUID inviteId, UUID userId) {
        DirectChatInvite invite = findPendingInvite(inviteId, userId);
        invite.setStatus(RoomInviteStatus.ACCEPTED);
        invite.setRespondedAt(LocalDateTime.now());
        DirectChatInvite savedInvite = directChatInviteRepository.save(invite);
        Room room = roomService.createDirectRoom(invite.getInviterId(), invite.getInvitedUserId());
        return new DirectChatInviteAcceptResponse(toResponse(savedInvite), room);
    }

    @Transactional
    public DirectChatInviteResponse reject(UUID inviteId, UUID userId) {
        DirectChatInvite invite = findPendingInvite(inviteId, userId);
        invite.setStatus(RoomInviteStatus.REJECTED);
        invite.setRespondedAt(LocalDateTime.now());
        return toResponse(directChatInviteRepository.save(invite));
    }

    private DirectChatInvite findPendingInvite(UUID inviteId, UUID userId) {
        DirectChatInvite invite = directChatInviteRepository.findById(inviteId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_INVITE_NOT_FOUND));
        if (!invite.getInvitedUserId().equals(userId)) {
            throw new AppException(ErrorCode.ROOM_INVITE_ACCESS_DENIED);
        }
        if (invite.getStatus() != RoomInviteStatus.PENDING) {
            throw new AppException(ErrorCode.ROOM_INVITE_INVALID_STATE);
        }
        return invite;
    }

    private DirectChatInviteResponse toResponse(DirectChatInvite invite) {
        Map<UUID, UserSummaryResponse> summaries = userLookupService
                .summaries(List.of(invite.getInviterId(), invite.getInvitedUserId()))
                .stream()
                .collect(Collectors.toMap(UserSummaryResponse::id, Function.identity()));
        return new DirectChatInviteResponse(
                invite.getId(),
                summaries.get(invite.getInviterId()),
                summaries.get(invite.getInvitedUserId()),
                invite.getStatus(),
                invite.getCreatedAt(),
                invite.getRespondedAt()
        );
    }
}
