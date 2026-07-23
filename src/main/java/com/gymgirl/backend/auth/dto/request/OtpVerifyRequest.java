package com.gymgirl.backend.auth.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.UUID;

public record OtpVerifyRequest(
        @NotNull(message = "Mã yêu cầu OTP không được để trống")
        UUID challengeId,
        @NotBlank(message = "OTP không được để trống")
        @Pattern(regexp = "\\d{6}", message = "OTP phải gồm 6 chữ số")
        String code,
        @NotBlank(message = "Mã thiết bị không được để trống")
        @Size(max = 100, message = "Mã thiết bị không được vượt quá 100 ký tự")
        String deviceId
) {
}
