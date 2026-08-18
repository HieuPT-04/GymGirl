package com.gymgirl.backend.membership.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.membership.dto.request.CreateCustomerPackageRequest;
import com.gymgirl.backend.membership.dto.response.CustomerPackageResponse;
import com.gymgirl.backend.membership.service.CustomerPackageService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/customers/{customerId}/packages")
@RequiredArgsConstructor
public class CustomerPackageController {

    private final CustomerPackageService customerPackageService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CustomerPackageResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerId,
            @RequestHeader("Idempotency-Key")
            @NotBlank @Size(max = 100) String idempotencyKey,
            @Valid @RequestBody CreateCustomerPackageRequest request
    ) {
        return ApiResponse.created(
                "Tạo gói và ghi nhận thanh toán thành công",
                customerPackageService.create(
                        actorId(jwt),
                        customerId,
                        idempotencyKey,
                        request
                )
        );
    }

    @GetMapping
    public ApiResponse<List<CustomerPackageResponse>> list(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerId
    ) {
        return ApiResponse.success(
                customerPackageService.list(actorId(jwt), customerId)
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
