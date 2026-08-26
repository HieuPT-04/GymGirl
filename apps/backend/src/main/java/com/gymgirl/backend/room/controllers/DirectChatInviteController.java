package com.gymgirl.backend.room.controllers;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.room.dto.DirectChatInviteAcceptResponse;
import com.gymgirl.backend.room.dto.DirectChatInviteRequest;
import com.gymgirl.backend.room.dto.DirectChatInviteResponse;
import com.gymgirl.backend.room.services.DirectChatInviteService;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.bind.annotation.PathVariable;

@RestController
@RequestMapping("/direct-chat-invites")
@RequiredArgsConstructor
public class DirectChatInviteController {

    private final DirectChatInviteService directChatInviteService;

    @PostMapping
    public ApiResponse<DirectChatInviteResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @RequestBody DirectChatInviteRequest request
    ) {
        return ApiResponse.created(
                "Đã gửi lời mời chat",
                directChatInviteService.create(
                        UUID.fromString(jwt.getSubject()),
                        request.getInvitedUserId()
                )
        );
    }

    @GetMapping("/pending")
    public ApiResponse<List<DirectChatInviteResponse>> pending(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(
                directChatInviteService.pendingFor(UUID.fromString(jwt.getSubject()))
        );
    }

    @PatchMapping("/{inviteId}/accept")
    public ApiResponse<DirectChatInviteAcceptResponse> accept(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID inviteId
    ) {
        return ApiResponse.success(
                "Đã chấp nhận lời mời chat",
                directChatInviteService.accept(inviteId, UUID.fromString(jwt.getSubject()))
        );
    }

    @PatchMapping("/{inviteId}/reject")
    public ApiResponse<DirectChatInviteResponse> reject(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID inviteId
    ) {
        return ApiResponse.success(
                "Đã từ chối lời mời chat",
                directChatInviteService.reject(inviteId, UUID.fromString(jwt.getSubject()))
        );
    }
}
