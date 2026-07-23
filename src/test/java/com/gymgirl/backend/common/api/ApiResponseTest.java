package com.gymgirl.backend.common.api;

import com.gymgirl.backend.exception.ErrorCode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ApiResponseTest {

    @Test
    void createsSuccessfulResponse() {
        ApiResponse<String> response = ApiResponse.success("payload");

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(response.getCode()).isEqualTo("SUCCESS");
        assertThat(response.getData()).isEqualTo("payload");
    }

    @Test
    void createsBusinessErrorResponse() {
        ApiResponse<Void> response = ApiResponse.error(
                ErrorCode.RESOURCE_NOT_FOUND,
                "/api/customers/123"
        );

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getStatus()).isEqualTo(404);
        assertThat(response.getCode()).isEqualTo("RESOURCE_NOT_FOUND");
        assertThat(response.getPath()).isEqualTo("/api/customers/123");
        assertThat(response.getTimestamp()).isNotNull();
        assertThat(response.getRequestId()).isNotBlank();
    }
}
