package com.gymgirl.backend.auth.service;

import com.gymgirl.backend.auth.dto.request.ChangePasswordRequest;
import com.gymgirl.backend.auth.dto.request.LoginRequest;
import com.gymgirl.backend.auth.dto.request.OtpRequest;
import com.gymgirl.backend.auth.dto.request.OtpVerifyRequest;
import com.gymgirl.backend.auth.dto.request.RefreshTokenRequest;
import com.gymgirl.backend.auth.dto.response.MeResponse;
import com.gymgirl.backend.auth.dto.response.OtpChallengeResponse;
import com.gymgirl.backend.auth.dto.response.TokenResponse;
import com.gymgirl.backend.auth.entity.OtpChallenge;
import com.gymgirl.backend.auth.entity.RefreshSession;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.mapper.AuthMapper;
import com.gymgirl.backend.auth.repository.OtpChallengeRepository;
import com.gymgirl.backend.auth.repository.RefreshSessionRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.auth.security.JwtTokenService;
import com.gymgirl.backend.auth.security.JwtTokenService.IssuedAccessToken;
import com.gymgirl.backend.auth.security.OtpCodeProvider;
import com.gymgirl.backend.auth.security.RefreshTokenCodec;
import com.gymgirl.backend.auth.security.RefreshTokenCodec.RefreshTokenMaterial;
import com.gymgirl.backend.common.util.PhoneNormalizer;
import com.gymgirl.backend.config.properties.JwtProperties;
import com.gymgirl.backend.config.properties.OtpProperties;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.time.Clock;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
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
    private final AuthMapper authMapper;
    private final OtpProperties otpProperties;
    private final JwtProperties jwtProperties;
    private final Clock clock;

    @Transactional
    public TokenResponse login(LoginRequest request) {
        UserAccount account = findActiveAccount(
                PhoneNormalizer.normalizeVietnamesePhone(request.phone())
        );
        if (account.getPasswordHash() == null) {
            return createSession(account, request.deviceId(), clock.instant());
        }
        if (request.password() == null || request.password().isBlank()) {
            throw new AppException(ErrorCode.PASSWORD_REQUIRED);
        }
        if (!passwordMatches(account, request.password())) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS);
        }
        return createSession(account, request.deviceId(), clock.instant());
    }

    @Transactional
    public void changePassword(UUID authenticatedUserId, ChangePasswordRequest request) {
        UserAccount account = userAccountRepository.findById(authenticatedUserId)
                .orElseThrow(() -> new AppException(ErrorCode.ACCOUNT_NOT_REGISTERED));
        ensureActive(account);
        if (request.newPassword() == null || request.newPassword().isBlank()) {
            throw new AppException(ErrorCode.INVALID_REQUEST);
        }
        if (account.getPasswordHash() != null && !passwordMatches(account, request.currentPassword())) {
            throw new AppException(ErrorCode.INVALID_CREDENTIALS);
        }
        if (account.getPasswordHash() != null && passwordMatches(account, request.newPassword())) {
            throw new AppException(ErrorCode.PASSWORD_REUSE_NOT_ALLOWED);
        }
        account.changePassword(passwordEncoder.encode(request.newPassword()));
    }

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
        return authMapper.toOtpChallengeResponse(challenge);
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

        IssuedAccessToken accessToken = jwtTokenService.issue(account, replacement.getId());
        return authMapper.toTokenResponse(
                accessToken,
                replacementToken.token(),
                replacement.getExpiresAt(),
                account.isPasswordChangeRequired()
        );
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
        return authMapper.toMeResponse(account);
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
        return authMapper.toTokenResponse(
                accessToken,
                refreshToken.token(),
                session.getExpiresAt(),
                account.isPasswordChangeRequired()
        );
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

    private boolean passwordMatches(UserAccount account, String rawPassword) {
        if (rawPassword == null) return false;
        return passwordEncoder.matches(rawPassword, account.getPasswordHash());
    }

}
