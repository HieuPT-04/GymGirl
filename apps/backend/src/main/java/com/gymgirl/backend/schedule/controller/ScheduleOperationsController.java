package com.gymgirl.backend.schedule.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.schedule.dto.response.ScheduleOperationsResponse;
import com.gymgirl.backend.schedule.service.ScheduleOperationsQueryService;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/schedule-weeks/{scheduleWeekId}/operations")
@RequiredArgsConstructor
public class ScheduleOperationsController {

    private final ScheduleOperationsQueryService queryService;

    @GetMapping
    public ApiResponse<ScheduleOperationsResponse> get(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID scheduleWeekId
    ) {
        return ApiResponse.success(queryService.get(
                UUID.fromString(jwt.getSubject()),
                scheduleWeekId
        ));
    }
}
