package com.gymgirl.backend.auth.security;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SecureOtpCodeProviderTest {

    private final SecureOtpCodeProvider provider = new SecureOtpCodeProvider();

    @Test
    void generatesSixDigitOtp() {
        assertThat(provider.generate()).matches("\\d{6}");
    }
}
