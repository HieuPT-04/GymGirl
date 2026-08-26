package com.gymgirl.backend.auth.controller;

import com.gymgirl.backend.auth.dto.response.UserSummaryResponse;
import com.gymgirl.backend.auth.service.UserLookupService;
import com.gymgirl.backend.common.api.ApiResponse;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/users")
@RequiredArgsConstructor
public class UserLookupController {

    private final UserLookupService userLookupService;

    @GetMapping("/search")
    public ApiResponse<UserSummaryResponse> findByPhone(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam String phone
    ) {
        return ApiResponse.success(
                userLookupService.findByPhone(UUID.fromString(jwt.getSubject()), phone)
        );
    }

    @GetMapping("/summaries")
    public ApiResponse<List<UserSummaryResponse>> summaries(
            @RequestParam List<UUID> ids
    ) {
        return ApiResponse.success(userLookupService.summaries(ids));
    }
}
