package com.gymgirl.backend.auth.controller;

import com.gymgirl.backend.auth.dto.response.MeResponse;
import com.gymgirl.backend.auth.service.AuthService;
import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.customer.dto.response.CustomerSelfProfileResponse;
import com.gymgirl.backend.customer.service.CustomerSelfProfileService;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me")
@RequiredArgsConstructor
public class MeController {

    private final AuthService authService;
    private final CustomerSelfProfileService customerSelfProfileService;

    @GetMapping
    public ApiResponse<MeResponse> getMe(@AuthenticationPrincipal Jwt jwt) {
        return ApiResponse.success(authService.getMe(UUID.fromString(jwt.getSubject())));
    }

    @GetMapping("/customer-profile")
    public ApiResponse<CustomerSelfProfileResponse> getCustomerProfile(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(
                customerSelfProfileService.get(UUID.fromString(jwt.getSubject()))
        );
    }
}
