package com.gymgirl.backend.common;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.gymgirl.backend.exception.ErrorCode;
import java.util.List;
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
    List<FieldErrorDetail> errors;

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
                null
        );
    }

    public static <T> ApiResponse<T> error(ErrorCode errorCode, String path) {
        return error(errorCode, errorCode.getMessage(), path, null);
    }

    public static <T> ApiResponse<T> error(
            ErrorCode errorCode,
            String message,
            String path
    ) {
        return error(errorCode, message, path, null);
    }

    public static <T> ApiResponse<T> error(
            ErrorCode errorCode,
            String path,
            List<FieldErrorDetail> errors
    ) {
        return error(errorCode, errorCode.getMessage(), path, errors);
    }

    private static <T> ApiResponse<T> error(
            ErrorCode errorCode,
            String message,
            String path,
            List<FieldErrorDetail> errors
    ) {
        return new ApiResponse<>(
                false,
                errorCode.getStatus().value(),
                errorCode.getCode(),
                message,
                null,
                path,
                errors
        );
    }
}
