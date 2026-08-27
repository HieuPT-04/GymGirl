package com.gymgirl.backend.room.services;

import com.gymgirl.backend.Message.entities.Message;
import com.gymgirl.backend.Message.repositories.MessageRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.dto.RoomConversationResponse;
import com.gymgirl.backend.room.entities.Room;
import com.gymgirl.backend.room.entities.RoomMember;
import com.gymgirl.backend.room.enums.RoomRole;
import com.gymgirl.backend.room.enums.RoomType;
import com.gymgirl.backend.room.repositories.RoomMemberRepository;
import com.gymgirl.backend.room.repositories.RoomRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class RoomService {

    private final RoomRepository roomRepository;
    private final RoomMemberRepository roomMemberRepository;
    private final MessageRepository messageRepository;
    private final RoomRealtimePublisher roomRealtimePublisher;
    @Transactional
    public synchronized Room createDirectRoom(UUID userA, UUID userB) {

        if (userA.equals(userB)) {
            throw new AppException(ErrorCode.ROOM_DIRECT_SELF_NOT_ALLOWED);
        }

        List<UUID> commonRoomIds =
                roomMemberRepository.findCommonRoomIds(userA, userB);

        for (UUID roomId : commonRoomIds) {
            Room existingRoom = roomRepository.findById(roomId).orElse(null);

            if (existingRoom != null &&
                    existingRoom.getType() == RoomType.DIRECT) {

                return existingRoom;
            }
        }

        Room room = Room.builder()
                .type(RoomType.DIRECT)
                .createdAt(LocalDateTime.now())
                .build();

        Room savedRoom = roomRepository.save(room);

        RoomMember memberA = RoomMember.builder()
                .roomId(savedRoom.getId())
                .userId(userA)
                .role(RoomRole.MEMBER)
                .joinedAt(LocalDateTime.now())
                .build();

        RoomMember memberB = RoomMember.builder()
                .roomId(savedRoom.getId())
                .userId(userB)
                .role(RoomRole.MEMBER)
                .joinedAt(LocalDateTime.now())
                .build();

        roomMemberRepository.saveAll(
                List.of(memberA, memberB)
        );

        return savedRoom;
    }

    public List<RoomMember> getRoomMembers(UUID roomId) {
        if (!roomRepository.existsById(roomId)) {
            throw new AppException(ErrorCode.ROOM_NOT_FOUND);
        }

        return roomMemberRepository.findByRoomId(roomId);
    }
    @Transactional
    public void transferOwnership(
            UUID roomId,
            UUID currentOwnerId,
            UUID newOwnerId
    ) {
        RoomMember currentOwner = roomMemberRepository
                .findByRoomIdAndUserId(roomId, currentOwnerId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_MEMBER_NOT_FOUND));

        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_NOT_FOUND));

        if (room.getType() != RoomType.GROUP) {
            throw new AppException(ErrorCode.ROOM_DIRECT_OPERATION_NOT_ALLOWED);
        }

        if (currentOwner.getRole() != RoomRole.OWNER) {
            throw new AppException(ErrorCode.ROOM_OWNER_REQUIRED);
        }

        RoomMember newOwner = roomMemberRepository
                .findByRoomIdAndUserId(roomId, newOwnerId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_MEMBER_NOT_FOUND));

        if (currentOwnerId.equals(newOwnerId)) {
            throw new AppException(ErrorCode.ROOM_OWNER_TRANSFER_INVALID);
        }

        currentOwner.setRole(RoomRole.ADMIN);
        newOwner.setRole(RoomRole.OWNER);

        roomMemberRepository.save(currentOwner);
        roomMemberRepository.save(newOwner);

        room.setOwnerId(newOwnerId);
        roomRepository.save(room);
        roomRealtimePublisher.ownerTransferred(roomId, newOwnerId);
    }
    @Transactional
    public void leaveRoom(UUID roomId, UUID userId) {

        RoomMember member = roomMemberRepository
                .findByRoomIdAndUserId(roomId, userId)
                .orElseThrow(() ->
                        new AppException(ErrorCode.ROOM_MEMBER_REQUIRED)
                );
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_NOT_FOUND));

        if (room.getType() == RoomType.DIRECT) {
            throw new AppException(ErrorCode.ROOM_DIRECT_OPERATION_NOT_ALLOWED);
        }
        if (member.getRole() == RoomRole.OWNER) {
            throw new AppException(ErrorCode.ROOM_ROLE_CHANGE_NOT_ALLOWED);
        }

        roomMemberRepository.delete(member);
        roomRealtimePublisher.memberLeft(roomId, userId);
    }
    @Transactional
    public RoomMember changeRole(
            UUID roomId,
            UUID requesterId,
            UUID targetUserId,
            RoomRole newRole
    ) {
        RoomMember requester = roomMemberRepository
                .findByRoomIdAndUserId(roomId, requesterId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_MEMBER_REQUIRED));

        if (requester.getRole() != RoomRole.OWNER) {
            throw new AppException(ErrorCode.ROOM_OWNER_REQUIRED);
        }
        if (newRole == null) {
            throw new AppException(ErrorCode.ROOM_ROLE_REQUIRED);
        }
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_NOT_FOUND));

        if (room.getType() != RoomType.GROUP) {
            throw new AppException(ErrorCode.ROOM_DIRECT_OPERATION_NOT_ALLOWED);
        }
        RoomMember target = roomMemberRepository
                .findByRoomIdAndUserId(roomId, targetUserId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_MEMBER_NOT_FOUND));

        if (target.getRole() == RoomRole.OWNER) {
            throw new AppException(ErrorCode.ROOM_ROLE_CHANGE_NOT_ALLOWED);
        }

        if (newRole == RoomRole.OWNER) {
            throw new AppException(ErrorCode.ROOM_ROLE_CHANGE_NOT_ALLOWED);
        }

        target.setRole(newRole);

        RoomMember savedMember = roomMemberRepository.save(target);

        roomRealtimePublisher.roleChanged(roomId, targetUserId, newRole.name());

        return savedMember;
    }
    @Transactional
    public void kickMember(
            UUID roomId,
            UUID requesterId,
            UUID targetUserId
    ) {
        RoomMember requester = roomMemberRepository
                .findByRoomIdAndUserId(roomId, requesterId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_MEMBER_REQUIRED));

        RoomMember target = roomMemberRepository
                .findByRoomIdAndUserId(roomId, targetUserId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_MEMBER_NOT_FOUND));
        if (requester.getRole() == RoomRole.ADMIN &&
                target.getRole() == RoomRole.ADMIN) {
            throw new AppException(ErrorCode.ROOM_ROLE_CHANGE_NOT_ALLOWED);
        }
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new AppException(ErrorCode.ROOM_NOT_FOUND));

        if (room.getType() != RoomType.GROUP) {
            throw new AppException(ErrorCode.ROOM_DIRECT_OPERATION_NOT_ALLOWED);
        }
        boolean canKick =
                requester.getRole() == RoomRole.OWNER ||
                        requester.getRole() == RoomRole.ADMIN;

        if (!canKick) {
            throw new AppException(ErrorCode.ROOM_ADMIN_OR_OWNER_REQUIRED);
        }

        if (target.getRole() == RoomRole.OWNER) {
            throw new AppException(ErrorCode.ROOM_ROLE_CHANGE_NOT_ALLOWED);
        }

        roomMemberRepository.delete(target);
        roomRealtimePublisher.memberKicked(roomId, targetUserId);
    }

    public List<Room> getRoomsByUser(UUID userId) {

        List<UUID> roomIds = roomMemberRepository
                .findByUserId(userId)
                .stream()
                .map(RoomMember::getRoomId)
                .toList();

        return roomRepository.findAllById(roomIds);
    }

    public List<RoomConversationResponse> getConversationRoomsByUser(UUID userId) {

        return getRoomsByUser(userId).stream()
                .map(room -> {
                    Message lastMessage = messageRepository
                            .findRecentMessages(room.getId(), PageRequest.of(0, 1))
                            .stream()
                            .findFirst()
                            .orElse(null);

                    return RoomConversationResponse.builder()
                            .id(room.getId())
                            .type(room.getType())
                            .name(room.getName())
                            .ownerId(room.getOwnerId())
                            .createdAt(room.getCreatedAt())
                            .lastMessage(lastMessage != null ? lastMessage.getContent() : null)
                            .lastMessageAt(lastMessage != null ? lastMessage.getCreatedAt() : null)
                            .unreadCount(messageRepository.countUnreadIncomingMessages(
                                    room.getId(),
                                    userId
                            ))
                            .build();
                })
                .sorted((left, right) -> {
                    LocalDateTime leftTime = left.getLastMessageAt() != null
                            ? left.getLastMessageAt()
                            : left.getCreatedAt();
                    LocalDateTime rightTime = right.getLastMessageAt() != null
                            ? right.getLastMessageAt()
                            : right.getCreatedAt();
                    if (leftTime == null && rightTime == null) return 0;
                    if (leftTime == null) return 1;
                    if (rightTime == null) return -1;
                    return rightTime.compareTo(leftTime);
                })
                .toList();
    }

    @Transactional
    public Room createGroupRoom(
            UUID ownerId,
            String name,
            List<UUID> memberIds
    ) {
        if (name == null || name.isBlank()) {
            throw new AppException(ErrorCode.ROOM_GROUP_NAME_REQUIRED);
        }

        Room room = Room.builder()
                .type(RoomType.GROUP)
                .name(name.trim())
                .ownerId(ownerId)
                .createdAt(LocalDateTime.now())
                .build();

        Room savedRoom = roomRepository.save(room);

        RoomMember owner = RoomMember.builder()
                .roomId(savedRoom.getId())
                .userId(ownerId)
                .role(RoomRole.OWNER)
                .joinedAt(LocalDateTime.now())
                .build();

        roomMemberRepository.save(owner);

        if (memberIds != null) {
            List<RoomMember> members = memberIds.stream()
                    .filter(userId -> !userId.equals(ownerId))
                    .distinct()
                    .map(userId -> RoomMember.builder()
                            .roomId(savedRoom.getId())
                            .userId(userId)
                            .role(RoomRole.MEMBER)
                            .joinedAt(LocalDateTime.now())
                            .build())
                    .toList();

            roomMemberRepository.saveAll(members);
        }

        return savedRoom;
    }
}
