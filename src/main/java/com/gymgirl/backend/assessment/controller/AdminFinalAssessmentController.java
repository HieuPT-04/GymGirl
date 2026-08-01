package com.gymgirl.backend.assessment.controller;

import com.gymgirl.backend.assessment.dto.response.FinalAssessmentQueueResponse;
import com.gymgirl.backend.assessment.service.AdminFinalAssessmentQueryService;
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
@RequestMapping("/admin/final-assessments")
@RequiredArgsConstructor
public class AdminFinalAssessmentController {

    private final AdminFinalAssessmentQueryService queryService;

    @GetMapping
    public ApiResponse<List<FinalAssessmentQueueResponse>> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId
    ) {
        return ApiResponse.success(queryService.get(
                UUID.fromString(jwt.getSubject()),
                branchId
        ));
    }
}
