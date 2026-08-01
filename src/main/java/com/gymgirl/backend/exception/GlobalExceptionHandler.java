package com.gymgirl.backend.exception;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.common.api.FieldErrorDetail;
import com.gymgirl.backend.common.api.RequestIdSupport;
import com.gymgirl.backend.observability.RequestLogContext;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.ConstraintViolationException;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.resource.NoResourceFoundException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(AppException.class)
    ResponseEntity<ApiResponse<Void>> handleAppException(
            AppException exception,
            HttpServletRequest request
    ) {
        ErrorCode errorCode = exception.getErrorCode();
        RequestLogContext.setErrorCode(request, errorCode);
        ApiResponse<Void> response = ApiResponse.error(
                errorCode,
                exception.getMessage(),
                request.getRequestURI(),
                null,
                RequestIdSupport.resolve(request)
        );
        return ResponseEntity.status(errorCode.getStatus()).body(response);
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ApiResponse<Void>> handleMethodArgumentNotValid(
            MethodArgumentNotValidException exception,
            HttpServletRequest request
    ) {
        RequestLogContext.setErrorCode(request, ErrorCode.VALIDATION_ERROR);
        List<FieldErrorDetail> errors = exception.getBindingResult()
                .getFieldErrors()
                .stream()
                .map(error -> new FieldErrorDetail(error.getField(), error.getDefaultMessage()))
                .toList();

        ApiResponse<Void> response = ApiResponse.error(
                ErrorCode.VALIDATION_ERROR,
                ErrorCode.VALIDATION_ERROR.getMessage(),
                request.getRequestURI(),
                errors,
                RequestIdSupport.resolve(request)
        );
        return ResponseEntity.badRequest().body(response);
    }

    @ExceptionHandler(ConstraintViolationException.class)
    ResponseEntity<ApiResponse<Void>> handleConstraintViolation(
            ConstraintViolationException exception,
            HttpServletRequest request
    ) {
        RequestLogContext.setErrorCode(request, ErrorCode.VALIDATION_ERROR);
        List<FieldErrorDetail> errors = exception.getConstraintViolations()
                .stream()
                .map(violation -> new FieldErrorDetail(
                        violation.getPropertyPath().toString(),
                        violation.getMessage()
                ))
                .toList();

        ApiResponse<Void> response = ApiResponse.error(
                ErrorCode.VALIDATION_ERROR,
                ErrorCode.VALIDATION_ERROR.getMessage(),
                request.getRequestURI(),
                errors,
                RequestIdSupport.resolve(request)
        );
        return ResponseEntity.badRequest().body(response);
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ApiResponse<Void>> handleUnreadableMessage(
            HttpMessageNotReadableException exception,
            HttpServletRequest request
    ) {
        RequestLogContext.setErrorCode(request, ErrorCode.INVALID_REQUEST);
        ApiResponse<Void> response = ApiResponse.error(
                ErrorCode.INVALID_REQUEST,
                ErrorCode.INVALID_REQUEST.getMessage(),
                request.getRequestURI(),
                null,
                RequestIdSupport.resolve(request)
        );
        return ResponseEntity.badRequest().body(response);
    }

    @ExceptionHandler(AccessDeniedException.class)
    ResponseEntity<ApiResponse<Void>> handleAccessDenied(
            AccessDeniedException exception,
            HttpServletRequest request
    ) {
        ErrorCode errorCode = ErrorCode.ACCESS_DENIED;
        RequestLogContext.setErrorCode(request, errorCode);
        ApiResponse<Void> response = ApiResponse.error(
                errorCode,
                errorCode.getMessage(),
                request.getRequestURI(),
                null,
                RequestIdSupport.resolve(request)
        );
        return ResponseEntity.status(errorCode.getStatus()).body(response);
    }

    @ExceptionHandler(NoResourceFoundException.class)
    ResponseEntity<ApiResponse<Void>> handleNoResourceFound(
            NoResourceFoundException exception,
            HttpServletRequest request
    ) {
        ErrorCode errorCode = ErrorCode.RESOURCE_NOT_FOUND;
        RequestLogContext.setErrorCode(request, errorCode);
        ApiResponse<Void> response = ApiResponse.error(
                errorCode,
                errorCode.getMessage(),
                request.getRequestURI(),
                null,
                RequestIdSupport.resolve(request)
        );
        return ResponseEntity.status(errorCode.getStatus()).body(response);
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ApiResponse<Void>> handleUnexpectedException(
            Exception exception,
            HttpServletRequest request
    ) {
        ErrorCode errorCode = ErrorCode.INTERNAL_SERVER_ERROR;
        RequestLogContext.setErrorCode(request, errorCode);
        ApiResponse<Void> response = ApiResponse.error(
                errorCode,
                errorCode.getMessage(),
                request.getRequestURI(),
                null,
                RequestIdSupport.resolve(request)
        );
        return ResponseEntity.status(errorCode.getStatus()).body(response);
    }
}
