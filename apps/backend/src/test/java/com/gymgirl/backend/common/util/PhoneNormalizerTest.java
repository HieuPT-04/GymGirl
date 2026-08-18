package com.gymgirl.backend.common.util;

import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PhoneNormalizerTest {

    @Test
    void normalizesSupportedVietnamesePhoneFormats() {
        assertThat(PhoneNormalizer.normalizeVietnamesePhone("+84 901-234-567"))
                .isEqualTo("0901234567");
        assertThat(PhoneNormalizer.normalizeVietnamesePhone("84901234567"))
                .isEqualTo("0901234567");
        assertThat(PhoneNormalizer.normalizeVietnamesePhone("0901.234.567"))
                .isEqualTo("0901234567");
    }

    @Test
    void rejectsInvalidPhone() {
        assertThatThrownBy(() -> PhoneNormalizer.normalizeVietnamesePhone("123"))
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.INVALID_PHONE);
    }
}
