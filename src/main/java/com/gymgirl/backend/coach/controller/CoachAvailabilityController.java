package com.gymgirl.backend.coach.controller;

import com.gymgirl.backend.coach.dto.request.CreateCoachAvailabilityRequest;
import com.gymgirl.backend.coach.dto.request.UpdateCoachAvailabilityRequest;
import com.gymgirl.backend.coach.dto.response.CoachTimeRangeResponse;
import com.gymgirl.backend.coach.service.CoachService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/coach-availabilities")
@RequiredArgsConstructor
public class CoachAvailabilityController {

    private final CoachService coachService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CoachTimeRangeResponse> createMine(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateCoachAvailabilityRequest request
    ) {
        return ApiResponse.created(
                "Thêm lịch rảnh thành công",
                coachService.addOwnAvailability(actorId(jwt), request)
        );
    }

    @PatchMapping("/{availabilityId}")
    public ApiResponse<CoachTimeRangeResponse> update(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID availabilityId,
            @Valid @RequestBody UpdateCoachAvailabilityRequest request
    ) {
        return ApiResponse.success(
                "Cập nhật lịch rảnh thành công",
                coachService.updateAvailability(
                        actorId(jwt),
                        availabilityId,
                        request
                )
        );
    }

    @DeleteMapping("/{availabilityId}")
    public ApiResponse<Void> delete(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID availabilityId
    ) {
        coachService.deleteAvailability(actorId(jwt), availabilityId);
        return ApiResponse.success("Hủy lịch rảnh thành công", null);
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
