package com.gymgirl.backend.observability;

import com.gymgirl.backend.common.api.RequestIdSupport;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.util.concurrent.TimeUnit;
import lombok.extern.slf4j.Slf4j;
import org.slf4j.MDC;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Slf4j
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class RequestLoggingFilter extends OncePerRequestFilter {

    private final OperationalMetrics metrics;

    public RequestLoggingFilter(OperationalMetrics metrics) {
        this.metrics = metrics;
    }

    @Autowired
    RequestLoggingFilter(ObjectProvider<OperationalMetrics> metricsProvider) {
        this.metrics = metricsProvider.getIfAvailable();
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String requestId = RequestIdSupport.resolve(request);
        response.setHeader(RequestIdSupport.HEADER_NAME, requestId);
        long startedAt = System.nanoTime();

        MDC.put("requestId", requestId);
        try {
            filterChain.doFilter(request, response);
        } finally {
            long durationMs = TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - startedAt);
            if (response.getStatus() >= 500 && metrics != null) {
                metrics.recordServerError(request.getMethod());
            }
            log.info(
                    "request requestId={} method={} path={} status={} durationMs={} errorCode={}",
                    requestId,
                    request.getMethod(),
                    request.getRequestURI(),
                    response.getStatus(),
                    durationMs,
                    RequestLogContext.getErrorCode(request)
            );
            MDC.remove("requestId");
        }
    }
}
