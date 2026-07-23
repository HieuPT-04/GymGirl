package com.gymgirl.backend.exception;

import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class GlobalExceptionHandlerTest {

    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    private final HttpServletRequest request = mock(HttpServletRequest.class);

    @Test
    void returnsConfiguredBusinessError() {
        when(request.getRequestURI()).thenReturn("/api/customers/123");

        ResponseEntity<ApiResponse<Void>> response = handler.handleAppException(
                new AppException(ErrorCode.RESOURCE_NOT_FOUND, "Không tìm thấy khách hàng"),
                request
        );

        assertThat(response.getStatusCode().value()).isEqualTo(404);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getCode()).isEqualTo("RESOURCE_NOT_FOUND");
        assertThat(response.getBody().getMessage()).isEqualTo("Không tìm thấy khách hàng");
        assertThat(response.getBody().getTimestamp()).isNotNull();
        assertThat(response.getBody().getRequestId()).isNotBlank();
    }

    @Test
    void doesNotExposeUnexpectedExceptionMessage() {
        when(request.getRequestURI()).thenReturn("/api/customers");

        ResponseEntity<ApiResponse<Void>> response = handler.handleUnexpectedException(
                new RuntimeException("database password"),
                request
        );

        assertThat(response.getStatusCode().value()).isEqualTo(500);
        assertThat(response.getBody()).isNotNull();
        assertThat(response.getBody().getMessage()).isEqualTo("Hệ thống đang gặp sự cố");
        assertThat(response.getBody().getRequestId()).isNotBlank();
    }
}
