package com.gymgirl.backend.schedule.dto.request;

import jakarta.validation.constraints.NotNull;
import java.util.UUID;

public record AssignCoachRequest(@NotNull UUID coachId) {
}
