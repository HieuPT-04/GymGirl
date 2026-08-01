package com.gymgirl.backend.observability;

import com.gymgirl.backend.exception.ErrorCode;
import io.micrometer.core.instrument.simple.SimpleMeterRegistry;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import static org.assertj.core.api.Assertions.assertThat;

@ExtendWith(OutputCaptureExtension.class)
class RequestLoggingFilterTest {

    private final SimpleMeterRegistry meterRegistry = new SimpleMeterRegistry();
    private final RequestLoggingFilter filter = new RequestLoggingFilter(
            new OperationalMetrics(meterRegistry)
    );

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

    @Test
    void countsServerErrorsWithoutUsingRequestPathAsMetricTag() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest(
                "GET",
                "/customers/123"
        );
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, (servletRequest, servletResponse) ->
                ((MockHttpServletResponse) servletResponse).setStatus(503));

        assertThat(meterRegistry.get("gymgirl.api.server.errors")
                .tag("method", "GET")
                .counter()
                .count()).isEqualTo(1);
        assertThat(meterRegistry.get("gymgirl.api.server.errors")
                .counter()
                .getId()
                .getTag("path")).isNull();
    }
}
