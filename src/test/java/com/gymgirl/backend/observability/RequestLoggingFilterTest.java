package com.gymgirl.backend.observability;

import com.gymgirl.backend.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(OutputCaptureExtension.class)
class RequestLoggingFilterTest {

    private final RequestLoggingFilter filter = new RequestLoggingFilter();

    @Test
    void propagatesRequestIdAndLogsRequestResult(CapturedOutput output) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/customers");
        request.addHeader("X-Request-ID", "request-123");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, (servletRequest, servletResponse) -> {
            RequestLogContext.setErrorCode(request, ErrorCode.VALIDATION_ERROR);
            ((MockHttpServletResponse) servletResponse).setStatus(400);
        });

        assertThat(response.getHeader("X-Request-ID")).isEqualTo("request-123");
        assertThat(output)
                .contains("request requestId=request-123")
                .contains("method=POST")
                .contains("path=/api/customers")
                .contains("status=400")
                .contains("durationMs=")
                .contains("errorCode=VALIDATION_ERROR");
    }
}
