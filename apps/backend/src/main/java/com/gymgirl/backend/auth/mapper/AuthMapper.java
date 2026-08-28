package com.gymgirl.backend.auth.mapper;

import com.gymgirl.backend.auth.dto.response.MeResponse;
import com.gymgirl.backend.auth.dto.response.OtpChallengeResponse;
import com.gymgirl.backend.auth.dto.response.TokenResponse;
import com.gymgirl.backend.auth.entity.OtpChallenge;
import com.gymgirl.backend.auth.entity.Role;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.security.JwtTokenService.IssuedAccessToken;
import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(config = CentralMapperConfig.class)
public interface AuthMapper {

    @Mapping(target = "challengeId", source = "id")
    OtpChallengeResponse toOtpChallengeResponse(OtpChallenge challenge);

    @Mapping(target = "phone", source = "normalizedPhone")
    MeResponse toMeResponse(UserAccount account);

    @Mapping(target = "accessToken", source = "accessToken.token")
    @Mapping(target = "refreshToken", source = "refreshToken")
    @Mapping(target = "tokenType", constant = "Bearer")
    @Mapping(target = "accessExpiresAt", source = "accessToken.expiresAt")
    @Mapping(target = "refreshExpiresAt", source = "refreshExpiresAt")
    @Mapping(target = "passwordChangeRequired", source = "passwordChangeRequired")
    TokenResponse toTokenResponse(
            IssuedAccessToken accessToken,
            String refreshToken,
            Instant refreshExpiresAt,
            boolean passwordChangeRequired
    );

    default List<String> mapRoles(Set<Role> roles) {
        return roles.stream()
                .map(Role::getCode)
                .sorted()
                .toList();
    }
}
