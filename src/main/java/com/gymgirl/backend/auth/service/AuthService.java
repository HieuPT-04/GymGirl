package com.gymgirl.backend.auth.service;

import com.gymgirl.backend.auth.dto.request.OtpRequest;
import com.gymgirl.backend.auth.dto.request.OtpVerifyRequest;
import com.gymgirl.backend.auth.dto.request.RefreshTokenRequest;
import com.gymgirl.backend.auth.dto.response.MeResponse;
import com.gymgirl.backend.auth.dto.response.OtpChallengeResponse;
import com.gymgirl.backend.auth.dto.response.TokenResponse;
import com.gymgirl.backend.auth.entity.OtpChallenge;
import com.gymgirl.backend.auth.entity.RefreshSession;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.OtpChallengeRepository;
import com.gymgirl.backend.auth.repository.RefreshSessionRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.auth.security.JwtTokenService;
import com.gymgirl.backend.auth.security.JwtTokenService.IssuedAccessToken;
import com.gymgirl.backend.auth.security.OtpCodeProvider;
import com.gymgirl.backend.auth.security.RefreshTokenCodec;
import com.gymgirl.backend.auth.security.RefreshTokenCodec.RefreshTokenMaterial;
import com.gymgirl.backend.common.PhoneNormalizer;
import com.gymgirl.backend.config.properties.JwtProperties;
import com.gymgirl.backend.config.properties.OtpProperties;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserAccountRepository userAccountRepository;
    private final OtpChallengeRepository otpChallengeRepository;
    private final RefreshSessionRepository refreshSessionRepository;
    private final OtpAttemptRecorder otpAttemptRecorder;
    private final SessionRevoker sessionRevoker;
    private final OtpCodeProvider otpCodeProvider;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenCodec refreshTokenCodec;
    private final JwtTokenService jwtTokenService;
    private final OtpProperties otpProperties;
    private final JwtProperties jwtProperties;
    private final Clock clock;

    @Transactional
    public OtpChallengeResponse requestOtp(OtpRequest request, String requestIp) {
        UserAccount account = findActiveAccount(
                PhoneNormalizer.normalizeVietnamesePhone(request.phone())
        );
        Instant now = clock.instant();

        otpChallengeRepository.findTopByUserIdOrderByCreatedAtDesc(account.getId())
                .filter(challenge -> now.isBefore(challenge.getResendAvailableAt()))
                .ifPresent(challenge -> {
                    throw new AppException(ErrorCode.OTP_RESEND_TOO_SOON);
                });

        Instant oneHourAgo = now.minus(1, ChronoUnit.HOURS);
        long sentByPhone = otpChallengeRepository.countByUserIdAndCreatedAtAfter(
                account.getId(),
                oneHourAgo
        );
        long sentByIp = otpChallengeRepository.countByRequestIpAndCreatedAtAfter(
                requestIp,
                oneHourAgo
        );
        long sentByDevice = otpChallengeRepository.countByDeviceIdAndCreatedAtAfter(
                request.deviceId(),
                oneHourAgo
        );
        if (sentByPhone >= otpProperties.maxSendsPerHour()
                || sentByIp >= otpProperties.maxSendsPerHour()
                || sentByDevice >= otpProperties.maxSendsPerHour()) {
            throw new AppException(ErrorCode.OTP_RATE_LIMITED);
        }

        OtpChallenge challenge = new OtpChallenge(
                UUID.randomUUID(),
                account.getId(),
                passwordEncoder.encode(otpCodeProvider.generate()),
                now.plus(otpProperties.ttlMinutes(), ChronoUnit.MINUTES),
                now.plus(otpProperties.resendSeconds(), ChronoUnit.SECONDS),
                otpProperties.maxAttempts(),
                requestIp,
                request.deviceId(),
                now
        );
        otpChallengeRepository.save(challenge);
        return toResponse(challenge);
    }

    @Transactional
    public TokenResponse verifyOtp(OtpVerifyRequest request) {
        OtpChallenge challenge = otpChallengeRepository.findById(request.challengeId())
                .orElseThrow(() -> new AppException(ErrorCode.OTP_INVALID_OR_EXPIRED));
        Instant now = clock.instant();

        boolean valid = challenge.isUsableAt(now)
                && Objects.equals(challenge.getDeviceId(), request.deviceId())
                && passwordEncoder.matches(request.code(), challenge.getOtpHash());
        if (!valid) {
            if (challenge.isUsableAt(now)) {
                otpAttemptRecorder.recordFailure(challenge.getId());
            }
            throw new AppException(ErrorCode.OTP_INVALID_OR_EXPIRED);
        }

        UserAccount account = userAccountRepository.findById(challenge.getUserId())
                .orElseThrow(() -> new AppException(ErrorCode.ACCOUNT_NOT_REGISTERED));
        ensureActive(account);
        challenge.consume(now);
        otpChallengeRepository.save(challenge);
        return createSession(account, request.deviceId(), now);
    }

    @Transactional
    public TokenResponse refresh(RefreshTokenRequest request) {
        UUID sessionId = refreshTokenCodec.extractSessionId(request.refreshToken());
        RefreshSession current = refreshSessionRepository.findById(sessionId)
                .orElseThrow(() -> new AppException(ErrorCode.REFRESH_TOKEN_INVALID));

        if (!refreshTokenCodec.matches(request.refreshToken(), current.getTokenHash())) {
            throw new AppException(ErrorCode.REFRESH_TOKEN_INVALID);
        }

        Instant now = clock.instant();
        if (current.getRevokedAt() != null) {
            sessionRevoker.revokeAllNow(current.getUserId());
            throw new AppException(ErrorCode.SESSION_REVOKED);
        }
        if (!current.isActiveAt(now)) {
            throw new AppException(ErrorCode.SESSION_REVOKED);
        }
        if (!Objects.equals(current.getDeviceId(), request.deviceId())) {
            throw new AppException(ErrorCode.REFRESH_TOKEN_INVALID);
        }

        UserAccount account = userAccountRepository.findById(current.getUserId())
                .orElseThrow(() -> new AppException(ErrorCode.ACCOUNT_NOT_REGISTERED));
        ensureActive(account);

        RefreshTokenMaterial replacementToken = refreshTokenCodec.generate();
        RefreshSession replacement = new RefreshSession(
                replacementToken.sessionId(),
                account.getId(),
                replacementToken.tokenHash(),
                request.deviceId(),
                now.plus(jwtProperties.refreshTtlDays(), ChronoUnit.DAYS),
                now
        );
        refreshSessionRepository.save(replacement);
        current.rotateTo(replacement.getId(), now);
        refreshSessionRepository.save(current);

        IssuedAccessToken accessToken = jwtTokenService.issue(account, replacement.getId());
        return tokenResponse(accessToken, replacementToken.token(), replacement.getExpiresAt());
    }

    @Transactional
    public void logout(String refreshToken, UUID authenticatedUserId) {
        UUID sessionId = refreshTokenCodec.extractSessionId(refreshToken);
        RefreshSession session = refreshSessionRepository.findById(sessionId)
                .orElseThrow(() -> new AppException(ErrorCode.REFRESH_TOKEN_INVALID));
        if (!session.getUserId().equals(authenticatedUserId)
                || !refreshTokenCodec.matches(refreshToken, session.getTokenHash())) {
            throw new AppException(ErrorCode.REFRESH_TOKEN_INVALID);
        }
        if (session.getRevokedAt() == null) {
            session.revoke(clock.instant());
            refreshSessionRepository.save(session);
        }
    }

    @Transactional
    public void logoutAll(UUID authenticatedUserId) {
        sessionRevoker.revokeAll(authenticatedUserId, clock.instant());
    }

    @Transactional(readOnly = true)
    public MeResponse getMe(UUID authenticatedUserId) {
        UserAccount account = userAccountRepository.findById(authenticatedUserId)
                .orElseThrow(() -> new AppException(ErrorCode.ACCOUNT_NOT_REGISTERED));
        ensureActive(account);
        List<String> roles = account.getRoles().stream()
                .map(role -> role.getCode())
                .sorted()
                .toList();
        return new MeResponse(account.getId(), account.getNormalizedPhone(), roles);
    }

    private TokenResponse createSession(UserAccount account, String deviceId, Instant now) {
        RefreshTokenMaterial refreshToken = refreshTokenCodec.generate();
        RefreshSession session = new RefreshSession(
                refreshToken.sessionId(),
                account.getId(),
                refreshToken.tokenHash(),
                deviceId,
                now.plus(jwtProperties.refreshTtlDays(), ChronoUnit.DAYS),
                now
        );
        refreshSessionRepository.save(session);
        IssuedAccessToken accessToken = jwtTokenService.issue(account, session.getId());
        return tokenResponse(accessToken, refreshToken.token(), session.getExpiresAt());
    }

    private UserAccount findActiveAccount(String normalizedPhone) {
        UserAccount account = userAccountRepository.findByNormalizedPhone(normalizedPhone)
                .orElseThrow(() -> new AppException(ErrorCode.ACCOUNT_NOT_REGISTERED));
        ensureActive(account);
        return account;
    }

    private void ensureActive(UserAccount account) {
        if (!account.isActive()) {
            throw new AppException(ErrorCode.ACCOUNT_INACTIVE);
        }
    }

    private OtpChallengeResponse toResponse(OtpChallenge challenge) {
        return new OtpChallengeResponse(
                challenge.getId(),
                challenge.getExpiresAt(),
                challenge.getResendAvailableAt()
        );
    }

    private TokenResponse tokenResponse(
            IssuedAccessToken accessToken,
            String refreshToken,
            Instant refreshExpiresAt
    ) {
        return new TokenResponse(
                accessToken.token(),
                refreshToken,
                "Bearer",
                accessToken.expiresAt(),
                refreshExpiresAt
        );
    }
}
