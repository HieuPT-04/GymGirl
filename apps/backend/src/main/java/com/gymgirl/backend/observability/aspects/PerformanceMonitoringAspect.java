package com.gymgirl.backend.observability.aspects;

import com.gymgirl.backend.observability.services.PerformanceLogService;
import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.stereotype.Component;
//spring AOP
@Aspect
@Component
@Slf4j
public class PerformanceMonitoringAspect {

    private static final long SLOW_METHOD_THRESHOLD_MS = 500;

    /**
     * @Lazy prevents circular proxy issue: PerformanceLogService is a Spring bean
     * that also sits in the services package matched by our pointcut.
     * Without @Lazy, Spring tries to create both beans at startup simultaneously.
     */
    @Autowired
    @Lazy
    private PerformanceLogService performanceLogService;

    /**
     * Monitor all service methods EXCEPT PerformanceLogService itself.
     * Excluding PerformanceLogService prevents infinite recursion:
     *   BusinessService → aspect → PerformanceLogService.save()
     *   → aspect → PerformanceLogService.save() → ...
     */
    @Around(
        "execution(* com.gymgirl.backend..services..*(..))" +
        " && !within(com.gymgirl.backend.observability.services.PerformanceLogService)" +
        " && !within(com.gymgirl.backend.errorLog.services.ErrorLogService)"
    )
    public Object monitorPerformance(ProceedingJoinPoint joinPoint) throws Throwable {
        long start = System.nanoTime();

        try {
            return joinPoint.proceed();
        } finally {
            long durationMs = (System.nanoTime() - start) / 1_000_000;

            String className = joinPoint.getSignature().getDeclaringType().getSimpleName();
            String methodName = joinPoint.getSignature().getName();

            if (durationMs >= SLOW_METHOD_THRESHOLD_MS) {
                log.warn("SLOW METHOD: {}.{}() took {} ms", className, methodName, durationMs);
                try {
                    performanceLogService.save(className, methodName, durationMs);
                } catch (Exception ex) {
                    // Never let monitoring failure propagate to the business call
                    log.error("Failed to persist performance log for {}.{}(): {}",
                            className, methodName, ex.getMessage());
                }
            } else {
                log.debug("PERFORMANCE: {}.{}() took {} ms", className, methodName, durationMs);
            }
        }
    }
}
