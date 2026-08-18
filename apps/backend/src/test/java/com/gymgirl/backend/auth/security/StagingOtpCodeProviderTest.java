package com.gymgirl.backend.auth.security;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class StagingOtpCodeProviderTest {

    @Test
    void returnsConfiguredOtp() {
        assertThat(new StagingOtpCodeProvider("654321").generate()).isEqualTo("654321");
    }

    @Test
    void rejectsInvalidOtp() {
        assertThatThrownBy(() -> new StagingOtpCodeProvider("secret"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
