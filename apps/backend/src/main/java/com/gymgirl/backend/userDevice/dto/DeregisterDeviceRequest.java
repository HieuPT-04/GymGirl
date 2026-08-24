package com.gymgirl.backend.userDevice.dto;

import jakarta.validation.constraints.NotBlank;

public record DeregisterDeviceRequest(

        @NotBlank(message = "FCM token is required")
        String fcmToken

) {
}