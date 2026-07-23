package com.gymgirl.backend.auth.security;

import com.gymgirl.backend.auth.repository.RefreshSessionRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import java.time.Clock;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ActiveSessionJwtValidator implements OAuth2TokenValidator<Jwt> {

    private static final OAuth2Error INVALID_SESSION = new OAuth2Error(
            "invalid_token",
            "Session is not active",
            null
    );

    private final RefreshSessionRepository refreshSessionRepository;
    private final UserAccountRepository userAccountRepository;
    private final Clock clock;

    @Override
    public OAuth2TokenValidatorResult validate(Jwt token) {
        String sessionClaim = token.getClaimAsString("sid");
        if (sessionClaim == null) {
            return OAuth2TokenValidatorResult.failure(INVALID_SESSION);
        }

        try {
            UUID sessionId = UUID.fromString(sessionClaim);
            boolean active = refreshSessionRepository.findById(sessionId)
                    .filter(session -> session.isActiveAt(clock.instant()))
                    .flatMap(session -> userAccountRepository.findById(session.getUserId()))
                    .filter(account -> account.isActive())
                    .isPresent();
            return active
                    ? OAuth2TokenValidatorResult.success()
                    : OAuth2TokenValidatorResult.failure(INVALID_SESSION);
        } catch (IllegalArgumentException exception) {
            return OAuth2TokenValidatorResult.failure(INVALID_SESSION);
        }
    }
}
