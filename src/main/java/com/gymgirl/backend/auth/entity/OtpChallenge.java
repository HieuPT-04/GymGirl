package com.gymgirl.backend.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@Entity
@Table(name = "otp_challenges")
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class OtpChallenge {

    @Id
    UUID id;

    @Column(name = "user_id", nullable = false)
    UUID userId;

    @Column(name = "otp_hash", nullable = false)
    String otpHash;

    @Column(name = "expires_at", nullable = false)
    Instant expiresAt;

    @Column(name = "resend_available_at", nullable = false)
    Instant resendAvailableAt;

    @Column(name = "failed_attempts", nullable = false)
    int failedAttempts;

    @Column(name = "max_attempts", nullable = false)
    int maxAttempts;

    @Column(name = "consumed_at")
    Instant consumedAt;

    @Column(name = "request_ip")
    String requestIp;

    @Column(name = "device_id")
    String deviceId;

    @Column(name = "created_at", nullable = false)
    Instant createdAt;

    public OtpChallenge(
            UUID id,
            UUID userId,
            String otpHash,
            Instant expiresAt,
            Instant resendAvailableAt,
            int maxAttempts,
            String requestIp,
            String deviceId,
            Instant createdAt
    ) {
        this.id = id;
        this.userId = userId;
        this.otpHash = otpHash;
        this.expiresAt = expiresAt;
        this.resendAvailableAt = resendAvailableAt;
        this.maxAttempts = maxAttempts;
        this.requestIp = requestIp;
        this.deviceId = deviceId;
        this.createdAt = createdAt;
    }

    public boolean isUsableAt(Instant now) {
        return consumedAt == null
                && now.isBefore(expiresAt)
                && failedAttempts < maxAttempts;
    }

    public void recordFailedAttempt() {
        failedAttempts++;
    }

    public void consume(Instant now) {
        consumedAt = now;
    }
}
