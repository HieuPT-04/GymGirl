package com.gymgirl.backend.assessment.controller;

import com.gymgirl.backend.assessment.dto.request.AssignAssessmentCoachRequest;
import com.gymgirl.backend.assessment.dto.request.ReviewFinalAssessmentRequest;
import com.gymgirl.backend.assessment.dto.request.SubmitFinalAssessmentRequest;
import com.gymgirl.backend.assessment.dto.response.FinalAssessmentResponse;
import com.gymgirl.backend.assessment.service.FinalAssessmentService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/customer-packages/{customerPackageId}/final-assessment")
@RequiredArgsConstructor
public class FinalAssessmentController {

    private final FinalAssessmentService finalAssessmentService;

    @PutMapping("/assignee")
    public ApiResponse<FinalAssessmentResponse> assignCoach(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerPackageId,
            @Valid @RequestBody AssignAssessmentCoachRequest request
    ) {
        return ApiResponse.success(
                "Đã chỉ định PT đánh giá cuối",
                finalAssessmentService.assignCoach(
                        actorId(jwt),
                        customerPackageId,
                        request.coachId()
                )
        );
    }

    @PostMapping("/submit")
    public ApiResponse<FinalAssessmentResponse> submit(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerPackageId,
            @Valid @RequestBody SubmitFinalAssessmentRequest request
    ) {
        return ApiResponse.success(
                "Đã gửi đánh giá cuối",
                finalAssessmentService.submit(
                        actorId(jwt),
                        customerPackageId,
                        request
                )
        );
    }

    @PostMapping("/review")
    public ApiResponse<FinalAssessmentResponse> review(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerPackageId,
            @Valid @RequestBody ReviewFinalAssessmentRequest request
    ) {
        return ApiResponse.success(
                "Đã xử lý đánh giá cuối",
                finalAssessmentService.review(
                        actorId(jwt),
                        customerPackageId,
                        request
                )
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
