package com.gymgirl.backend.auth.dto.request;

import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
        String currentPassword,
        @Size(min = 6, max = 72, message = "Mật khẩu mới phải từ 6 đến 72 ký tự")
        String newPassword
) {
}
