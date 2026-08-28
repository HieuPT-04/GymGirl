package com.gymgirl.backend.auth.dto.response;

import java.util.List;
import java.util.UUID;

public record MeResponse(
        UUID id,
        String phone,
        List<String> roles,
        boolean passwordChangeRequired
) {
}
