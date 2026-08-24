package com.gymgirl.backend.userDevice.dto;

import jakarta.validation.constraints.NotBlank;

public record RegisterDeviceRequest(
        @NotBlank String fcmToken,
        @NotBlank String platform
) {}