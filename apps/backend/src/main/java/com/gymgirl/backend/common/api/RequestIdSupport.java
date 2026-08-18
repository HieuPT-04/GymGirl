package com.gymgirl.backend.common.api;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

public final class RequestIdSupport {

    public static final String HEADER_NAME = "X-Request-ID";
    private static final String ATTRIBUTE_NAME = RequestIdSupport.class.getName();
    private static final int MAX_LENGTH = 100;

    private RequestIdSupport() {
    }

    public static String resolve(HttpServletRequest request) {
        Object existingRequestId = request.getAttribute(ATTRIBUTE_NAME);
        if (existingRequestId instanceof String requestId && !requestId.isBlank()) {
            return requestId;
        }

        String headerRequestId = request.getHeader(HEADER_NAME);
        String requestId = isValid(headerRequestId)
                ? headerRequestId
                : UUID.randomUUID().toString();
        request.setAttribute(ATTRIBUTE_NAME, requestId);
        return requestId;
    }

    private static boolean isValid(String requestId) {
        return requestId != null
                && !requestId.isBlank()
                && requestId.length() <= MAX_LENGTH
                && requestId.matches("[A-Za-z0-9._-]+");
    }
}
