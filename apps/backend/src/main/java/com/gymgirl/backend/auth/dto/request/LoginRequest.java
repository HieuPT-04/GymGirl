package com.gymgirl.backend.auth.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Số điện thoại không được để trống")
        String phone,
        @Size(min = 6, max = 72, message = "Mật khẩu phải từ 6 đến 72 ký tự")
        String password,
        @NotBlank(message = "Thiết bị không được để trống")
        String deviceId
) {
}
