package com.gymgirl.backend.auth.dto.response;

import java.util.List;
import java.util.UUID;

public record UserSummaryResponse(
        UUID id,
        String phone,
        String displayName,
        String avatarUrl,
        List<String> roles
) {
}
