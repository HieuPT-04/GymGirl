package com.gymgirl.backend.schedule.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ReopenClassSessionRequest(
        @NotBlank @Size(max = 500) String reason
) {
}
