package com.gymgirl.backend.room.controllers;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.room.dto.CreateRoomInviteRequest;
import com.gymgirl.backend.room.entities.RoomInvite;
import com.gymgirl.backend.room.services.RoomInviteService;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/room-invites")
@RequiredArgsConstructor
public class RoomInviteController {

    private final RoomInviteService roomInviteService;

    @PostMapping("/{roomId}")
    public ApiResponse<RoomInvite> createInvite(
            @PathVariable UUID roomId,
            @RequestBody CreateRoomInviteRequest request
    ) {

        RoomInvite invite = roomInviteService.createInvite(
                roomId,
                request.getInviterId(),
                request.getInvitedUserId()
        );

        return ApiResponse.created("Tạo lời mời phòng thành công", invite);
    }

    @PatchMapping("/room-invites/{inviteId}/cancel")
    public ApiResponse<RoomInvite> cancelInvite(
            @PathVariable UUID inviteId,
            @RequestParam UUID requesterId
    ) {
        return ApiResponse.success(roomInviteService.cancelInvite(inviteId, requesterId));
    }


    @PostMapping("/{inviteId}/accept")
    public ApiResponse<RoomInvite> acceptInvite(
            @PathVariable UUID inviteId,
            @RequestParam UUID userId
    ) {
        return ApiResponse.success(roomInviteService.acceptInvite(inviteId, userId));
    }

    @PostMapping("/room-invites/{inviteId}/reject")
    public ApiResponse<RoomInvite> rejectInvite(
            @PathVariable UUID inviteId,
            @RequestParam UUID userId
    ) {
        return ApiResponse.success(roomInviteService.rejectInvite(inviteId, userId));
    }

    @GetMapping("/users/{userId}/room-invites")
    public ApiResponse<List<RoomInvite>> getPendingInvites(
            @PathVariable UUID userId
    ) {
        return ApiResponse.success(roomInviteService.getPendingInvites(userId));
    }
}
