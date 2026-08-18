package com.gymgirl.backend.config.properties;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.outbox")
public record OutboxProperties(
        @Min(1) @Max(100) int batchSize,
        @Min(1) @Max(20) int maxAttempts,
        @Min(1) @Max(3600) int retryBaseSeconds,
        @Min(10) @Max(3600) int claimTimeoutSeconds
) {
}
