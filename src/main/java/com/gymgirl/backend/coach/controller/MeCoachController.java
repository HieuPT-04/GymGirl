package com.gymgirl.backend.coach.controller;

import com.gymgirl.backend.coach.dto.response.CoachResponse;
import com.gymgirl.backend.assessment.dto.response.FinalAssessmentQueueResponse;
import com.gymgirl.backend.coach.dto.response.CoachClassResponse;
import com.gymgirl.backend.coach.service.CoachAssessmentQueryService;
import com.gymgirl.backend.coach.service.CoachClassQueryService;
import com.gymgirl.backend.coach.service.CoachService;
import com.gymgirl.backend.common.api.ApiResponse;
import java.util.UUID;
import java.time.Instant;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me/coach")
@RequiredArgsConstructor
public class MeCoachController {

    private final CoachService coachService;
    private final CoachClassQueryService coachClassQueryService;
    private final CoachAssessmentQueryService coachAssessmentQueryService;

    @GetMapping
    public ApiResponse<CoachResponse> me(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success(
                coachService.me(UUID.fromString(jwt.getSubject()))
        );
    }

    @GetMapping("/classes")
    public ApiResponse<List<CoachClassResponse>> classes(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam Instant from,
            @RequestParam Instant to
    ) {
        return ApiResponse.success(coachClassQueryService.get(
                UUID.fromString(jwt.getSubject()),
                from,
                to
        ));
    }

    @GetMapping("/final-assessments")
    public ApiResponse<List<FinalAssessmentQueueResponse>> finalAssessments(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(coachAssessmentQueryService.get(
                UUID.fromString(jwt.getSubject())
        ));
    }
}
