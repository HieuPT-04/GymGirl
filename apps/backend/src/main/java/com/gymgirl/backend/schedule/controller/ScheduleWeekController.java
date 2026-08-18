package com.gymgirl.backend.schedule.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.schedule.dto.response.ScheduleWeekResponse;
import com.gymgirl.backend.schedule.dto.response.CurrentNextScheduleWeeksResponse;
import com.gymgirl.backend.schedule.service.ScheduleWeekService;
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
@RequestMapping("/schedule-weeks")
@RequiredArgsConstructor
public class ScheduleWeekController {

    private final ScheduleWeekService scheduleWeekService;

    @GetMapping
    public ApiResponse<List<ScheduleWeekResponse>> currentAndNext(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId
    ) {
        return ApiResponse.success(
                scheduleWeekService.currentAndNext(
                        UUID.fromString(jwt.getSubject()),
                        branchId
                )
        );
    }

    @GetMapping("/current")
    public ApiResponse<CurrentNextScheduleWeeksResponse> currentPair(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId
    ) {
        return ApiResponse.success(
                scheduleWeekService.currentPair(
                        UUID.fromString(jwt.getSubject()),
                        branchId
                )
        );
    }
}
