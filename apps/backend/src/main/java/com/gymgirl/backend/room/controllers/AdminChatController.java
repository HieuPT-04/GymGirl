package com.gymgirl.backend.room.controllers;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.room.services.AdminDirectChatService;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/chat")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN') or hasRole('RECEPTIONIST')")
public class AdminChatController {

    private final AdminDirectChatService adminDirectChatService;

    @PostMapping("/ensure-default-rooms")
    public ApiResponse<Map<String, Integer>> ensureDefaultRooms(
            @AuthenticationPrincipal Jwt jwt
    ) {
        int processed = adminDirectChatService.ensureRoomsForAdmin(
                UUID.fromString(jwt.getSubject())
        );
        return ApiResponse.success(Map.of("processed", processed));
    }
}
