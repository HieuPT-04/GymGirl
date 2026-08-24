package com.gymgirl.backend.userDevice.controller;

import com.gymgirl.backend.userDevice.dto.DeregisterDeviceRequest;
import com.gymgirl.backend.userDevice.dto.RegisterDeviceRequest;
import com.gymgirl.backend.userDevice.service.UserDeviceService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;
@RestController
@RequestMapping("/api/devices")
@RequiredArgsConstructor
public class UserDeviceController {

    private final UserDeviceService userDeviceService;

    @PostMapping("/register")
    public ResponseEntity<Void> registerDevice(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody RegisterDeviceRequest request
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());

        userDeviceService.register(
                userId,
                request.fcmToken(),
                request.platform()
        );

        return ResponseEntity.noContent().build();
    }

    @PostMapping("/deregister")
    public ResponseEntity<Void> deregisterDevice(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody DeregisterDeviceRequest request
    ) {
        UUID userId = UUID.fromString(jwt.getSubject());

        userDeviceService.deregister(
                userId,
                request.fcmToken()
        );

        return ResponseEntity.noContent().build();
    }
}