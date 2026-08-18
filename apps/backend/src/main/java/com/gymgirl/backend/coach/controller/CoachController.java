package com.gymgirl.backend.coach.controller;

import com.gymgirl.backend.coach.dto.request.CreateCoachAvailabilityRequest;
import com.gymgirl.backend.coach.dto.request.CreateCoachLeaveRequest;
import com.gymgirl.backend.coach.dto.request.CreateCoachRequest;
import com.gymgirl.backend.coach.dto.request.UpdateCoachRequest;
import com.gymgirl.backend.coach.dto.response.CoachResponse;
import com.gymgirl.backend.coach.dto.response.CoachTimeRangeResponse;
import com.gymgirl.backend.coach.service.CoachService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/coaches")
@RequiredArgsConstructor
public class CoachController {

    private final CoachService coachService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CoachResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateCoachRequest request
    ) {
        return ApiResponse.created(
                "Tạo PT thành công",
                coachService.create(actorId(jwt), request)
        );
    }

    @GetMapping
    public ApiResponse<List<CoachResponse>> list(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId
    ) {
        return ApiResponse.success(coachService.list(actorId(jwt), branchId));
    }

    @PatchMapping("/{coachId}")
    public ApiResponse<CoachResponse> update(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID coachId,
            @Valid @RequestBody UpdateCoachRequest request
    ) {
        return ApiResponse.success(
                "Cập nhật PT thành công",
                coachService.update(actorId(jwt), coachId, request)
        );
    }

    @PostMapping("/{coachId}/availabilities")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CoachTimeRangeResponse> addAvailability(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID coachId,
            @Valid @RequestBody CreateCoachAvailabilityRequest request
    ) {
        return ApiResponse.created(
                "Thêm lịch rảnh thành công",
                coachService.addAvailability(actorId(jwt), coachId, request)
        );
    }

    @PostMapping("/{coachId}/leaves")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CoachTimeRangeResponse> addLeave(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID coachId,
            @Valid @RequestBody CreateCoachLeaveRequest request
    ) {
        return ApiResponse.created(
                "Thêm lịch nghỉ thành công",
                coachService.addLeave(actorId(jwt), coachId, request)
        );
    }

    @GetMapping("/{coachId}/schedule")
    public ApiResponse<List<CoachTimeRangeResponse>> schedule(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID coachId,
            @RequestParam Instant from,
            @RequestParam Instant to
    ) {
        return ApiResponse.success(
                coachService.schedule(actorId(jwt), coachId, from, to)
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
