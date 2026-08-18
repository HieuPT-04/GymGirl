package com.gymgirl.backend.schedule.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.schedule.dto.response.CustomerScheduleResponse;
import com.gymgirl.backend.schedule.service.CustomerScheduleService;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me/schedule")
@RequiredArgsConstructor
public class MeScheduleController {

    private final CustomerScheduleService customerScheduleService;

    @GetMapping
    public ApiResponse<CustomerScheduleResponse> get(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam(defaultValue = "current") String week
    ) {
        return ApiResponse.success(
                customerScheduleService.get(
                        UUID.fromString(jwt.getSubject()),
                        week
                )
        );
    }
}
