package com.gymgirl.backend.auth.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RefreshTokenRequest(
        @NotBlank(message = "Refresh token không được để trống")
        String refreshToken,
        @NotBlank(message = "Mã thiết bị không được để trống")
        @Size(max = 100, message = "Mã thiết bị không được vượt quá 100 ký tự")
        String deviceId
) {
}
