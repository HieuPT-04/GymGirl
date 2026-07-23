package com.gymgirl.backend.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.common.api.RequestIdSupport;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.observability.RequestLogContext;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.MediaType;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.security.web.access.AccessDeniedHandler;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class RestSecurityExceptionHandler
        implements AuthenticationEntryPoint, AccessDeniedHandler {

    private final ObjectMapper objectMapper;

    @Override
    public void commence(
            HttpServletRequest request,
            HttpServletResponse response,
            AuthenticationException exception
    ) throws IOException, ServletException {
        writeError(response, request, ErrorCode.UNAUTHORIZED);
    }

    @Override
    public void handle(
            HttpServletRequest request,
            HttpServletResponse response,
            AccessDeniedException exception
    ) throws IOException, ServletException {
        writeError(response, request, ErrorCode.ACCESS_DENIED);
    }

    private void writeError(
            HttpServletResponse response,
            HttpServletRequest request,
            ErrorCode errorCode
    ) throws IOException {
        RequestLogContext.setErrorCode(request, errorCode);
        response.setStatus(errorCode.getStatus().value());
        response.setCharacterEncoding("UTF-8");
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        String requestId = RequestIdSupport.resolve(request);
        response.setHeader(RequestIdSupport.HEADER_NAME, requestId);
        objectMapper.writeValue(
                response.getOutputStream(),
                ApiResponse.error(
                        errorCode,
                        errorCode.getMessage(),
                        request.getRequestURI(),
                        null,
                        requestId
                )
        );
    }
}
