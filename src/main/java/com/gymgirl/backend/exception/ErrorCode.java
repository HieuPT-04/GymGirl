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
    INVALID_REQUEST("Yêu cầu không hợp lệ", HttpStatus.BAD_REQUEST),
    VALIDATION_ERROR("Dữ liệu không hợp lệ", HttpStatus.BAD_REQUEST),

    // Authentication and authorization errors
    UNAUTHORIZED("Bạn chưa đăng nhập", HttpStatus.UNAUTHORIZED),
    ACCESS_DENIED("Bạn không có quyền thực hiện", HttpStatus.FORBIDDEN),

    // Account and phone errors
    ACCOUNT_NOT_REGISTERED(
            "Số điện thoại chưa được đăng ký",
            HttpStatus.NOT_FOUND
    ),
    ACCOUNT_INACTIVE("Tài khoản không hoạt động", HttpStatus.FORBIDDEN),
    INVALID_PHONE("Số điện thoại không hợp lệ", HttpStatus.BAD_REQUEST),
    PHONE_ALREADY_REGISTERED(
            "Số điện thoại đã được đăng ký",
            HttpStatus.CONFLICT
    ),

    // OTP errors
    OTP_RESEND_TOO_SOON(
            "Vui lòng chờ trước khi yêu cầu OTP mới",
            HttpStatus.TOO_MANY_REQUESTS
    ),
    OTP_RATE_LIMITED(
            "Đã vượt quá số lần gửi OTP cho phép",
            HttpStatus.TOO_MANY_REQUESTS
    ),
    OTP_INVALID_OR_EXPIRED(
            "OTP không đúng hoặc đã hết hạn",
            HttpStatus.BAD_REQUEST
    ),

    // Token and session errors
    REFRESH_TOKEN_INVALID(
            "Refresh token không hợp lệ",
            HttpStatus.UNAUTHORIZED
    ),
    SESSION_REVOKED(
            "Phiên đăng nhập đã hết hiệu lực",
            HttpStatus.UNAUTHORIZED
    ),

    // Resource and system errors
    RESOURCE_NOT_FOUND("Không tìm thấy dữ liệu", HttpStatus.NOT_FOUND),
    INTERNAL_SERVER_ERROR(
            "Hệ thống đang gặp sự cố",
            HttpStatus.INTERNAL_SERVER_ERROR
    );

    String message;
    HttpStatus status;

    public String getCode() {
        return name();
    }
}
