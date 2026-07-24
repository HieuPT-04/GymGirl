package com.gymgirl.backend.coach.controller;

import com.gymgirl.backend.coach.dto.response.CoachResponse;
import com.gymgirl.backend.coach.service.CoachService;
import com.gymgirl.backend.common.api.ApiResponse;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me/coach")
@RequiredArgsConstructor
public class MeCoachController {

    private final CoachService coachService;

    @GetMapping
    public ApiResponse<CoachResponse> me(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success(
                coachService.me(UUID.fromString(jwt.getSubject()))
        );
    }
}
