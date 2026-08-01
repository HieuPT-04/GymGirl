package com.gymgirl.backend.schedule.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.schedule.dto.request.ReopenClassSessionRequest;
import com.gymgirl.backend.schedule.dto.response.ClassClosureResponse;
import com.gymgirl.backend.schedule.service.ClassClosureService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/class-sessions/{classSessionId}")
@RequiredArgsConstructor
public class ClassClosureController {

    private final ClassClosureService classClosureService;

    @PostMapping("/close")
    public ApiResponse<ClassClosureResponse> close(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID classSessionId,
            @RequestHeader("Idempotency-Key")
            @NotBlank @Size(max = 100) String idempotencyKey
    ) {
        return ApiResponse.success(
                "Đóng lớp thành công",
                classClosureService.close(
                        actorId(jwt),
                        classSessionId,
                        idempotencyKey
                )
        );
    }

    @PostMapping("/reopen")
    public ApiResponse<ClassClosureResponse> reopen(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID classSessionId,
            @Valid @RequestBody ReopenClassSessionRequest request
    ) {
        return ApiResponse.success(
                "Mở lại lớp thành công",
                classClosureService.reopen(
                        actorId(jwt),
                        classSessionId,
                        request.reason()
                )
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
