package com.gymgirl.backend.room.controllers;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.room.dto.ChangeRoomRoleRequest;
import com.gymgirl.backend.room.dto.CreateDirectRoomRequest;
import com.gymgirl.backend.room.dto.CreateGroupRoomRequest;
import com.gymgirl.backend.room.dto.RoomConversationResponse;
import com.gymgirl.backend.room.dto.TransferOwnershipRequest;
import com.gymgirl.backend.room.entities.Room;
import com.gymgirl.backend.room.entities.RoomMember;
import com.gymgirl.backend.room.services.RoomService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/rooms")
@RequiredArgsConstructor
public class RoomController {

    private final RoomService roomService;


    @GetMapping("/user/{userId}")
    public ApiResponse<List<RoomConversationResponse>> getRoomsByUser(
            @PathVariable UUID userId
    ) {
        return ApiResponse.success(roomService.getConversationRoomsByUser(userId));
    }
    @DeleteMapping("/{roomId}/members/{userId}")
    public ApiResponse<Void> leaveRoom(
            @PathVariable UUID roomId,
            @PathVariable UUID userId
    ) {
        roomService.leaveRoom(roomId, userId);

        return ApiResponse.success("Rời phòng thành công", null);
    }
    @PatchMapping("/{roomId}/transfer-owner")
    public ApiResponse<Void> transferOwnership(
            @PathVariable UUID roomId,
            @RequestParam UUID currentOwnerId,
            @RequestBody TransferOwnershipRequest request
    ) {
        roomService.transferOwnership(
                roomId,
                currentOwnerId,
                request.getNewOwnerId()
        );

        return ApiResponse.success("Chuyển chủ phòng thành công", null);
    }
    @PatchMapping("/{roomId}/members/{targetUserId}/role")
    public ApiResponse<RoomMember> changeRole(
            @PathVariable UUID roomId,
            @PathVariable UUID targetUserId,
            @RequestParam UUID requesterId,
            @RequestBody ChangeRoomRoleRequest request
    ) {
        return ApiResponse.success(
                roomService.changeRole(
                        roomId,
                        requesterId,
                        targetUserId,
                        request.getRole()
                )
        );
    }

    @DeleteMapping("/{roomId}/members/{targetUserId}/kick")
    public ApiResponse<Void> kickMember(
            @PathVariable UUID roomId,
            @PathVariable UUID targetUserId,
            @RequestParam UUID requesterId
    ) {
        roomService.kickMember(
                roomId,
                requesterId,
                targetUserId
        );

        return ApiResponse.success("Xóa thành viên khỏi phòng thành công", null);
    }
    @GetMapping("/{roomId}/members")
    public ApiResponse<List<RoomMember>> getRoomMembers(
            @PathVariable UUID roomId
    ) {
        return ApiResponse.success(roomService.getRoomMembers(roomId));
    }

    @PostMapping("/direct")
    public ApiResponse<Room> createDirectRoom(
            @RequestBody CreateDirectRoomRequest request
    ) {
        Room room = roomService.createDirectRoom(
                request.getUserA(),
                request.getUserB()
        );

        return ApiResponse.created("Tạo phòng trực tiếp thành công", room);
    }

    @PostMapping("/group")
    public ApiResponse<Room> createGroupRoom(
            @RequestBody CreateGroupRoomRequest request
    ) {
        Room room = roomService.createGroupRoom(
                request.getOwnerId(),
                request.getName(),
                request.getMemberIds()
        );

        return ApiResponse.created("Tạo phòng nhóm thành công", room);
    }
}
