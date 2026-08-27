package com.gymgirl.backend.errorLog.dto;

import java.time.LocalDateTime;
import java.util.UUID;

public record ErrorLogDetailResponse(
        UUID id,
        String exceptionType,
        String message,
        String stackTrace,
        String requestMethod,
        String requestPath,
        Integer statusCode,
        String requestId,
        LocalDateTime createdAt
) {
}
