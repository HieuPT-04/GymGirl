package com.gymgirl.backend.errorLog.services;

import com.gymgirl.backend.errorLog.entities.ErrorLog;
import com.gymgirl.backend.errorLog.repositories.ErrorLogRepository;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.notification.service.UserNotificationService;
import jakarta.persistence.criteria.Predicate;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ErrorLogService {

    private static final List<Pattern> SENSITIVE_PATTERNS = List.of(
            Pattern.compile("(?i)(authorization\\s*[:=]\\s*bearer\\s+)[^\\s,;]+"),
            Pattern.compile("(?i)((password|otp|refresh[_-]?token|access[_-]?token|secret|credential)\\s*[:=]\\s*)[^\\s,;}]+")
    );

    private final ErrorLogRepository errorLogRepository;
    private final UserAccountRepository userAccountRepository;
    private final UserNotificationService notificationService;

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void save(
            Throwable exception,
            String requestMethod,
            String requestPath,
            int statusCode,
            String requestId
    ) {
        ErrorLog log = ErrorLog.builder()
                .exceptionType(exception.getClass().getName())
                .message(maskSensitive(exception.getMessage()))
                .stackTrace(maskSensitive(getStackTrace(exception)))
                .requestMethod(requestMethod)
                .requestPath(requestPath)
                .statusCode(statusCode)
                .requestId(requestId)
                .createdAt(LocalDateTime.now())
                .build();

        ErrorLog saved = errorLogRepository.save(log);
        createAdminNotifications(saved);
    }

    @Transactional(readOnly = true)
    public Page<ErrorLog> findAll(
            String search,
            String status,
            String method,
            Pageable pageable
    ) {
        return errorLogRepository.findAll(specification(search, status, method), pageable);
    }

    @Transactional(readOnly = true)
    public ErrorLog findById(UUID id) {
        return errorLogRepository.findById(id)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
    }

    @Transactional
    public void delete(UUID id) {
        if (!errorLogRepository.existsById(id)) {
            throw new AppException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        errorLogRepository.deleteById(id);
    }

    private Specification<ErrorLog> specification(
            String search,
            String status,
            String method
    ) {
        return (root, query, criteriaBuilder) -> {
            List<Predicate> predicates = new ArrayList<>();
            String keyword = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
            if (!keyword.isBlank()) {
                String like = "%" + keyword + "%";
                predicates.add(criteriaBuilder.or(
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("exceptionType")), like),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("message")), like),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("requestId")), like),
                        criteriaBuilder.like(criteriaBuilder.lower(root.get("requestPath")), like)
                ));
            }

            String normalizedStatus = status == null ? "" : status.trim();
            if (!normalizedStatus.isBlank() && !"ALL".equalsIgnoreCase(normalizedStatus)) {
                if ("4xx".equalsIgnoreCase(normalizedStatus)) {
                    predicates.add(criteriaBuilder.between(root.get("statusCode"), 400, 499));
                } else if ("5xx".equalsIgnoreCase(normalizedStatus)) {
                    predicates.add(criteriaBuilder.between(root.get("statusCode"), 500, 599));
                } else {
                    try {
                        predicates.add(criteriaBuilder.equal(root.get("statusCode"), Integer.parseInt(normalizedStatus)));
                    } catch (NumberFormatException ignored) {
                        predicates.add(criteriaBuilder.disjunction());
                    }
                }
            }

            String normalizedMethod = method == null ? "" : method.trim().toUpperCase(Locale.ROOT);
            if (!normalizedMethod.isBlank() && !"ALL".equals(normalizedMethod)) {
                predicates.add(criteriaBuilder.equal(criteriaBuilder.upper(root.get("requestMethod")), normalizedMethod));
            }

            return criteriaBuilder.and(predicates.toArray(Predicate[]::new));
        };
    }

    private String maskSensitive(String value) {
        if (value == null) return null;
        String masked = value;
        for (Pattern pattern : SENSITIVE_PATTERNS) {
            masked = pattern.matcher(masked).replaceAll("$1[REDACTED]");
        }
        return masked;
    }

    private String getStackTrace(Throwable exception) {
        StringWriter writer = new StringWriter();
        exception.printStackTrace(new PrintWriter(writer));
        return writer.toString();
    }

    private void createAdminNotifications(ErrorLog log) {
        if (log.getStatusCode() == null || log.getStatusCode() < 500) {
            return;
        }

        String exceptionName = shortException(log.getExceptionType());
        String method = log.getRequestMethod() == null ? "N/A" : log.getRequestMethod();
        String path = log.getRequestPath() == null ? "N/A" : log.getRequestPath();
        String status = log.getStatusCode() == null ? "N/A" : log.getStatusCode().toString();
        String body = truncate(exceptionName + " tại " + method + " " + path + " • " + status, 500);
        List<UserAccount> admins = userAccountRepository.findAllByRolesCodeAndStatus(
                RoleCode.ADMIN.name(),
                "ACTIVE"
        );
        admins.forEach(admin -> notificationService.createIfAbsent(
                admin.getId(),
                null,
                "ERROR_LOG_CREATED",
                "Lỗi hệ thống mới",
                body,
                "ERROR_LOG",
                log.getId().toString()
        ));
    }

    private String shortException(String exceptionType) {
        if (exceptionType == null || exceptionType.isBlank()) return "Exception";
        int index = exceptionType.lastIndexOf('.');
        return index >= 0 ? exceptionType.substring(index + 1) : exceptionType;
    }

    private String truncate(String value, int maxLength) {
        if (value.length() <= maxLength) return value;
        return value.substring(0, Math.max(0, maxLength - 1)) + "…";
    }
}
