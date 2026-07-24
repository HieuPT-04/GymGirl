package com.gymgirl.backend.config;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class SecurityTestController {

    @PostMapping("/auth/otp/request")
    String requestOtp() {
        return "ok";
    }

    @GetMapping("/test/private")
    String privateEndpoint() {
        return "ok";
    }
}
