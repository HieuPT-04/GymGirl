package com.gymgirl.backend.auth.security;

import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

@Component
@Profile("dev")
public class DevOtpCodeProvider implements OtpCodeProvider {

    static final String DEV_OTP = "123456";

    @Override
    public String generate() {
        return DEV_OTP;
    }
}
