package com.gymgirl.backend.common.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.exception.ErrorCode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ApiResponseTest {

    @Test
    void serializesSuccessfulResponseWithOnlySuccessMessageAndData()
            throws Exception {
        ApiResponse<String> response = ApiResponse.success("payload");
        JsonNode json = new ObjectMapper().valueToTree(response);

        assertThat(response.isSuccess()).isTrue();
        assertThat(response.getData()).isEqualTo("payload");
        assertThat(json.properties())
                .extracting(java.util.Map.Entry::getKey)
                .containsExactly("success", "message", "data");
        assertThat(json.path("message").asText()).isEqualTo("Thành công");
    }

    @Test
    void createsBusinessErrorResponse() {
        ApiResponse<Void> response = ApiResponse.error(
                ErrorCode.CUSTOMER_NOT_FOUND,
                "/api/customers/123"
        );

        assertThat(response.isSuccess()).isFalse();
        assertThat(response.getStatus()).isEqualTo(404);
        assertThat(response.getCode()).isEqualTo("CUSTOMER_NOT_FOUND");
        assertThat(response.getMessage()).isEqualTo("Không tìm thấy khách hàng");
        assertThat(response.getPath()).isEqualTo("/api/customers/123");
        assertThat(response.getTimestamp()).isNotNull();
        assertThat(response.getRequestId()).isNotBlank();
    }
}
