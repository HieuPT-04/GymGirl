package com.gymgirl.backend.notification.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.notification.dto.response.UserNotificationResponse;
import com.gymgirl.backend.notification.service.UserNotificationService;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me/notifications")
@RequiredArgsConstructor
public class MeNotificationController {

    private final UserNotificationService notificationService;

    @GetMapping
    public ApiResponse<List<UserNotificationResponse>> mine(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(notificationService.mine(actorId(jwt)));
    }

    @PatchMapping("/{notificationId}/read")
    public ApiResponse<UserNotificationResponse> markRead(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID notificationId
    ) {
        return ApiResponse.success(
                notificationService.markRead(actorId(jwt), notificationId)
        );
    }

    @PatchMapping("/read-all")
    public ApiResponse<Void> markAllRead(
            @AuthenticationPrincipal Jwt jwt
    ) {
        notificationService.markAllRead(actorId(jwt));
        return ApiResponse.success(null);
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
