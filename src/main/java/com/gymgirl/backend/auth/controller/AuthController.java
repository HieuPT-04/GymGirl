package com.gymgirl.backend.auth.controller;

import com.gymgirl.backend.auth.dto.request.LogoutRequest;
import com.gymgirl.backend.auth.dto.request.OtpRequest;
import com.gymgirl.backend.auth.dto.request.OtpVerifyRequest;
import com.gymgirl.backend.auth.dto.request.RefreshTokenRequest;
import com.gymgirl.backend.auth.dto.response.OtpChallengeResponse;
import com.gymgirl.backend.auth.dto.response.TokenResponse;
import com.gymgirl.backend.auth.service.AuthService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/otp/request")
    public ApiResponse<OtpChallengeResponse> requestOtp(
            @Valid @RequestBody OtpRequest request,
            HttpServletRequest servletRequest
    ) {
        return ApiResponse.success(
                "Đã tạo yêu cầu OTP",
                authService.requestOtp(request, servletRequest.getRemoteAddr())
        );
    }

    @PostMapping("/otp/verify")
    public ApiResponse<TokenResponse> verifyOtp(@Valid @RequestBody OtpVerifyRequest request) {
        return ApiResponse.success("Đăng nhập thành công", authService.verifyOtp(request));
    }

    @PostMapping("/refresh")
    public ApiResponse<TokenResponse> refresh(@Valid @RequestBody RefreshTokenRequest request) {
        return ApiResponse.success("Làm mới phiên đăng nhập thành công", authService.refresh(request));
    }

    @PostMapping("/logout")
    public ApiResponse<Void> logout(
            @Valid @RequestBody LogoutRequest request,
            @AuthenticationPrincipal Jwt jwt
    ) {
        authService.logout(request.refreshToken(), UUID.fromString(jwt.getSubject()));
        return ApiResponse.success("Đăng xuất thành công", null);
    }

    @PostMapping("/logout-all")
    public ApiResponse<Void> logoutAll(@AuthenticationPrincipal Jwt jwt) {
        authService.logoutAll(UUID.fromString(jwt.getSubject()));
        return ApiResponse.success("Đã đăng xuất khỏi tất cả thiết bị", null);
    }
}
