package com.gymgirl.backend.config.properties;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.otp")
public record OtpProperties(
        @Min(1) @Max(30) int ttlMinutes,
        @Min(1) @Max(600) int resendSeconds,
        @Min(1) @Max(10) int maxAttempts,
        @Min(1) @Max(100) int maxSendsPerHour
) {
}
