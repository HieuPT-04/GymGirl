package com.gymgirl.backend.common.api;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.gymgirl.backend.exception.ErrorCode;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.AccessLevel;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpStatus;

@Getter
@JsonInclude(JsonInclude.Include.NON_NULL)
@AllArgsConstructor(access = AccessLevel.PRIVATE)
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public class ApiResponse<T> {

    boolean success;
    Integer status;
    String code;
    String message;
    T data;
    String path;
    List<FieldErrorDetail> fieldErrors;
    Instant timestamp;
    String requestId;

    public static <T> ApiResponse<T> success(T data) {
        return success("Thành công", data);
    }

    public static <T> ApiResponse<T> success(String message, T data) {
        return new ApiResponse<>(
                true,
                HttpStatus.OK.value(),
                "SUCCESS",
                message,
                data,
                null,
                null,
                null,
                null
        );
    }

    public static <T> ApiResponse<T> created(String message, T data) {
        return new ApiResponse<>(
                true,
                HttpStatus.CREATED.value(),
                "CREATED",
                message,
                data,
                null,
                null,
                null,
                null
        );
    }

    public static <T> ApiResponse<T> error(ErrorCode errorCode, String path) {
        return error(errorCode, errorCode.getMessage(), path, null, UUID.randomUUID().toString());
    }

    public static <T> ApiResponse<T> error(
            ErrorCode errorCode,
            String message,
            String path
    ) {
        return error(errorCode, message, path, null, UUID.randomUUID().toString());
    }

    public static <T> ApiResponse<T> error(
            ErrorCode errorCode,
            String path,
            List<FieldErrorDetail> fieldErrors
    ) {
        return error(
                errorCode,
                errorCode.getMessage(),
                path,
                fieldErrors,
                UUID.randomUUID().toString()
        );
    }

    public static <T> ApiResponse<T> error(
            ErrorCode errorCode,
            String message,
            String path,
            List<FieldErrorDetail> fieldErrors,
            String requestId
    ) {
        return new ApiResponse<>(
                false,
                errorCode.getStatus().value(),
                errorCode.getCode(),
                message,
                null,
                path,
                fieldErrors,
                Instant.now(),
                requestId
        );
    }
}
