package com.gymgirl.backend.room.services;

import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.entities.Room;
import com.gymgirl.backend.room.entities.RoomInvite;
import com.gymgirl.backend.room.entities.RoomMember;
import com.gymgirl.backend.room.enums.RoomInviteStatus;
import com.gymgirl.backend.room.enums.RoomRole;
import com.gymgirl.backend.room.enums.RoomType;
import com.gymgirl.backend.room.repositories.RoomInviteRepository;
import com.gymgirl.backend.room.repositories.RoomMemberRepository;
import com.gymgirl.backend.room.repositories.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RoomInviteService {

    private final RoomInviteRepository roomInviteRepository;
    private final RoomRepository roomRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final RoomRealtimePublisher roomRealtimePublisher;
    @Transactional
    public RoomInvite createInvite(
            UUID roomId,
            UUID inviterId,
            UUID invitedUserId
    ) {


        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_NOT_FOUND));

        if (room.getType() != RoomType.GROUP) {
            throw new AppException(ErrorCode.ROOM_DIRECT_OPERATION_NOT_ALLOWED);
        }

        RoomMember inviter = roomMemberRepository
                .findByRoomIdAndUserId(roomId, inviterId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.ROOM_MEMBER_REQUIRED));

        if (inviter.getRole() != RoomRole.OWNER &&
                inviter.getRole() != RoomRole.ADMIN) {

            throw new AppException(ErrorCode.ROOM_ADMIN_OR_OWNER_REQUIRED);
        }
        if (inviterId.equals(invitedUserId)) {
            throw new AppException(ErrorCode.ROOM_OWNER_TRANSFER_INVALID);
        }
        if (roomMemberRepository.existsByRoomIdAndUserId(
                roomId,
                invitedUserId
        )) {
            throw new AppException(ErrorCode.ROOM_MEMBER_ALREADY_EXISTS);
        }

        boolean pendingInviteExists =
                roomInviteRepository
                        .existsByRoomIdAndInvitedUserIdAndStatus(
                                roomId,
                                invitedUserId,
                                RoomInviteStatus.PENDING
                        );

        if (pendingInviteExists) {
            throw new AppException(ErrorCode.ROOM_INVITE_ALREADY_EXISTS);
        }

        RoomInvite invite = RoomInvite.builder()
                .roomId(roomId)
                .inviterId(inviterId)
                .invitedUserId(invitedUserId)
                .status(RoomInviteStatus.PENDING)
                .createdAt(LocalDateTime.now())
                .build();
        RoomInvite savedInvite = roomInviteRepository.save(invite);

        roomRealtimePublisher.inviteCreated(roomId, invitedUserId);

        return savedInvite;
    }

    @Transactional
    public RoomInvite cancelInvite(
            UUID inviteId,
            UUID requesterId
    ) {



        RoomInvite invite = roomInviteRepository.findById(inviteId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.ROOM_INVITE_NOT_FOUND));

        if (invite.getStatus() != RoomInviteStatus.PENDING) {
            throw new AppException(ErrorCode.ROOM_INVITE_INVALID_STATE);
        }
        Room room = roomRepository.findById(invite.getRoomId())
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_NOT_FOUND));
        if (room.getType() != RoomType.GROUP) {
            throw new AppException(ErrorCode.ROOM_DIRECT_OPERATION_NOT_ALLOWED);
        }

        RoomMember requester = roomMemberRepository
                .findByRoomIdAndUserId(
                        invite.getRoomId(),
                        requesterId
                )
                .orElseThrow(() ->
                        new AppException(ErrorCode.ROOM_MEMBER_REQUIRED));

        if (requester.getRole() != RoomRole.OWNER &&
                !invite.getInviterId().equals(requesterId)) {
            throw new AppException(ErrorCode.ROOM_INVITE_ACCESS_DENIED);
        }



        invite.setStatus(RoomInviteStatus.CANCELLED);
        invite.setRespondedAt(LocalDateTime.now());

        RoomInvite savedInvite = roomInviteRepository.save(invite);

        roomRealtimePublisher.inviteCancelled(invite.getRoomId(), invite.getInvitedUserId());

        return savedInvite;
    }

    @Transactional
    public RoomInvite acceptInvite(
            UUID inviteId,
            UUID userId
    ) {

        RoomInvite invite = roomInviteRepository.findById(inviteId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.ROOM_INVITE_NOT_FOUND));

        // Chỉ user được mời mới được accept
        if (!invite.getInvitedUserId().equals(userId)) {
            throw new AppException(ErrorCode.ROOM_INVITE_ACCESS_DENIED);
        }

        // Invite phải đang pending
        if (invite.getStatus() != RoomInviteStatus.PENDING) {
            throw new AppException(ErrorCode.ROOM_INVITE_INVALID_STATE);
        }

        // Room phải tồn tại
        Room room = roomRepository.findById(invite.getRoomId())
                .orElseThrow(() ->
                        new AppException(ErrorCode.ROOM_NOT_FOUND));

        // Chỉ group mới dùng invite
        if (room.getType() != RoomType.GROUP) {
            throw new AppException(ErrorCode.ROOM_DIRECT_OPERATION_NOT_ALLOWED);
        }

        // User chưa được nằm trong room
        boolean alreadyMember =
                roomMemberRepository.existsByRoomIdAndUserId(
                        invite.getRoomId(),
                        userId
                );

        if (alreadyMember) {
            throw new AppException(ErrorCode.ROOM_MEMBER_ALREADY_EXISTS);
        }

        // 1. Thêm user vào room
        RoomMember member = RoomMember.builder()
                .roomId(invite.getRoomId())
                .userId(userId)
                .role(RoomRole.MEMBER)
                .joinedAt(LocalDateTime.now())
                .build();

        roomMemberRepository.save(member);

        // 2. Update invite
        invite.setStatus(RoomInviteStatus.ACCEPTED);
        invite.setRespondedAt(LocalDateTime.now());

        RoomInvite savedInvite =
                roomInviteRepository.save(invite);

        // 3. Gửi realtime event
        roomRealtimePublisher.memberJoined(invite.getRoomId(), userId);

        return savedInvite;
    }

    @Transactional
    public RoomInvite rejectInvite(
            UUID inviteId,
            UUID userId
    ) {

        RoomInvite invite = roomInviteRepository.findById(inviteId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.ROOM_INVITE_NOT_FOUND));

        if (!invite.getInvitedUserId().equals(userId)) {
            throw new AppException(ErrorCode.ROOM_INVITE_ACCESS_DENIED);
        }

        if (invite.getStatus() != RoomInviteStatus.PENDING) {
            throw new AppException(ErrorCode.ROOM_INVITE_INVALID_STATE);
        }

        Room room = roomRepository.findById(invite.getRoomId())
                .orElseThrow(() ->
                        new AppException(ErrorCode.ROOM_NOT_FOUND));

        if (room.getType() != RoomType.GROUP) {
            throw new AppException(ErrorCode.ROOM_DIRECT_OPERATION_NOT_ALLOWED);
        }

        invite.setStatus(RoomInviteStatus.REJECTED);
        invite.setRespondedAt(LocalDateTime.now());

        RoomInvite savedInvite = roomInviteRepository.save(invite);

        roomRealtimePublisher.inviteRejected(invite.getRoomId(), userId);

        return savedInvite;
    }

    public List<RoomInvite> getPendingInvites(UUID userId) {
        return roomInviteRepository.findByInvitedUserIdAndStatus(
                userId,
                RoomInviteStatus.PENDING
        );
    }
}
