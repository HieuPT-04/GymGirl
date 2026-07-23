package com.gymgirl.backend.auth.security;

import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;
import org.springframework.stereotype.Component;

@Component
public class RefreshTokenCodec {

    private static final int SECRET_BYTES = 32;

    private final SecureRandom secureRandom = new SecureRandom();

    public RefreshTokenMaterial generate() {
        UUID sessionId = UUID.randomUUID();
        byte[] secret = new byte[SECRET_BYTES];
        secureRandom.nextBytes(secret);
        String token = sessionId + "." + Base64.getUrlEncoder().withoutPadding().encodeToString(secret);
        return new RefreshTokenMaterial(sessionId, token, hash(token));
    }

    public UUID extractSessionId(String token) {
        if (token == null) {
            throw new AppException(ErrorCode.REFRESH_TOKEN_INVALID);
        }

        int separator = token.indexOf('.');
        if (separator <= 0) {
            throw new AppException(ErrorCode.REFRESH_TOKEN_INVALID);
        }

        try {
            return UUID.fromString(token.substring(0, separator));
        } catch (IllegalArgumentException exception) {
            throw new AppException(ErrorCode.REFRESH_TOKEN_INVALID);
        }
    }

    public boolean matches(String token, String expectedHash) {
        return MessageDigest.isEqual(
                hash(token).getBytes(StandardCharsets.US_ASCII),
                expectedHash.getBytes(StandardCharsets.US_ASCII)
        );
    }

    private String hash(String token) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }

    public record RefreshTokenMaterial(UUID sessionId, String token, String tokenHash) {
    }
}
