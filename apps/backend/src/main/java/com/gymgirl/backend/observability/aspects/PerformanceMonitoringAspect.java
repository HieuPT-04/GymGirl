package com.gymgirl.backend.observability.aspects;


import lombok.extern.slf4j.Slf4j;
import org.aspectj.lang.ProceedingJoinPoint;
import org.aspectj.lang.annotation.Around;
import org.aspectj.lang.annotation.Aspect;
import org.springframework.stereotype.Component;

@Aspect
@Component
@Slf4j
public class PerformanceMonitoringAspect {

    private static final long SLOW_METHOD_THRESHOLD_MS = 500;

    @Around("execution(* com.gymgirl.backend..services..*(..))")
    public Object monitorPerformance(
            ProceedingJoinPoint joinPoint
    ) throws Throwable {

        long start = System.nanoTime();

        try {
            return joinPoint.proceed();
        } finally {
            long end = System.nanoTime();

            long durationMs =
                    (end - start) / 1_000_000;

            String className =
                    joinPoint.getSignature()
                            .getDeclaringType()
                            .getSimpleName();

            String methodName =
                    joinPoint.getSignature()
                            .getName();

            if (durationMs >= SLOW_METHOD_THRESHOLD_MS) {
                log.warn(
                        "SLOW METHOD: {}.{}() took {} ms",
                        className,
                        methodName,
                        durationMs
                );
            } else {
                log.debug(
                        "PERFORMANCE: {}.{}() took {} ms",
                        className,
                        methodName,
                        durationMs
                );
            }
        }
    }
}