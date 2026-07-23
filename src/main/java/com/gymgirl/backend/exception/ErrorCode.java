package com.gymgirl.backend.exception;

import lombok.AccessLevel;
import lombok.Getter;
import lombok.RequiredArgsConstructor;
import lombok.experimental.FieldDefaults;
import org.springframework.http.HttpStatus;

@Getter
@RequiredArgsConstructor
@FieldDefaults(level = AccessLevel.PRIVATE, makeFinal = true)
public enum ErrorCode {

    // Common request and validation errors
    INVALID_REQUEST(HttpStatus.BAD_REQUEST, "INVALID_REQUEST", "Yêu cầu không hợp lệ"),
    VALIDATION_ERROR(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Dữ liệu không hợp lệ"),

    // Authentication and authorization errors
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", "Bạn chưa đăng nhập"),
    ACCESS_DENIED(HttpStatus.FORBIDDEN, "ACCESS_DENIED", "Bạn không có quyền thực hiện"),

    // Account and phone errors
    ACCOUNT_NOT_REGISTERED(
            HttpStatus.NOT_FOUND,
            "ACCOUNT_NOT_REGISTERED",
            "Số điện thoại chưa được đăng ký"
    ),
    ACCOUNT_INACTIVE(HttpStatus.FORBIDDEN, "ACCOUNT_INACTIVE", "Tài khoản không hoạt động"),
    INVALID_PHONE(HttpStatus.BAD_REQUEST, "INVALID_PHONE", "Số điện thoại không hợp lệ"),
    PHONE_ALREADY_REGISTERED(
            HttpStatus.CONFLICT,
            "PHONE_ALREADY_REGISTERED",
            "Số điện thoại đã được đăng ký"
    ),

    // OTP errors
    OTP_RESEND_TOO_SOON(
            HttpStatus.TOO_MANY_REQUESTS,
            "OTP_RESEND_TOO_SOON",
            "Vui lòng chờ trước khi yêu cầu OTP mới"
    ),
    OTP_RATE_LIMITED(
            HttpStatus.TOO_MANY_REQUESTS,
            "OTP_RATE_LIMITED",
            "Đã vượt quá số lần gửi OTP cho phép"
    ),
    OTP_INVALID_OR_EXPIRED(
            HttpStatus.BAD_REQUEST,
            "OTP_INVALID_OR_EXPIRED",
            "OTP không đúng hoặc đã hết hạn"
    ),

    // Token and session errors
    REFRESH_TOKEN_INVALID(
            HttpStatus.UNAUTHORIZED,
            "REFRESH_TOKEN_INVALID",
            "Refresh token không hợp lệ"
    ),
    SESSION_REVOKED(
            HttpStatus.UNAUTHORIZED,
            "SESSION_REVOKED",
            "Phiên đăng nhập đã hết hiệu lực"
    ),

    // Resource and system errors
    RESOURCE_NOT_FOUND(HttpStatus.NOT_FOUND, "RESOURCE_NOT_FOUND", "Không tìm thấy dữ liệu"),
    INTERNAL_SERVER_ERROR(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "INTERNAL_SERVER_ERROR",
            "Hệ thống đang gặp sự cố"
    );

    HttpStatus status;
    String code;
    String message;
}
