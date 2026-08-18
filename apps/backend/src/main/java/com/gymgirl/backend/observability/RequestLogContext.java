package com.gymgirl.backend.observability;

import com.gymgirl.backend.exception.ErrorCode;
import jakarta.servlet.http.HttpServletRequest;

public final class RequestLogContext {

    static final String ERROR_CODE_ATTRIBUTE = RequestLogContext.class.getName() + ".errorCode";

    private RequestLogContext() {
    }

    public static void setErrorCode(HttpServletRequest request, ErrorCode errorCode) {
        request.setAttribute(ERROR_CODE_ATTRIBUTE, errorCode.getCode());
    }

    static String getErrorCode(HttpServletRequest request) {
        Object errorCode = request.getAttribute(ERROR_CODE_ATTRIBUTE);
        return errorCode instanceof String value ? value : "-";
    }
}
