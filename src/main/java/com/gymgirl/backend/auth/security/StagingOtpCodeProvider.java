package com.gymgirl.backend.auth.security;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("staging")
public class StagingOtpCodeProvider implements OtpCodeProvider {

    private final String code;

    public StagingOtpCodeProvider(@Value("${app.staging.otp-code}") String code) {
        if (!code.matches("\\d{6}")) {
            throw new IllegalArgumentException("Staging OTP must contain exactly 6 digits");
        }
        this.code = code;
    }

    @Override
    public String generate() {
        return code;
    }
}
