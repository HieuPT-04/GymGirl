package com.gymgirl.backend.common.util;

import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;

public final class PhoneNormalizer {

    private PhoneNormalizer() {
    }

    public static String normalizeVietnamesePhone(String rawPhone) {
        if (rawPhone == null) {
            throw new AppException(ErrorCode.INVALID_PHONE);
        }

        String phone = rawPhone.replaceAll("[\\s.()\\-]", "");
        if (phone.startsWith("+84")) {
            phone = "0" + phone.substring(3);
        } else if (phone.startsWith("84") && phone.length() == 11) {
            phone = "0" + phone.substring(2);
        }

        if (!phone.matches("^0\\d{9}$")) {
            throw new AppException(ErrorCode.INVALID_PHONE);
        }
        return phone;
    }
}
