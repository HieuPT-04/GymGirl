package com.gymgirl.backend.membership.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.membership.dto.request.TransferCustomerPackageRequest;
import com.gymgirl.backend.membership.dto.response.CustomerPackageResponse;
import com.gymgirl.backend.membership.service.CustomerPackageService;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/customer-packages")
@RequiredArgsConstructor
public class CustomerPackageTransferController {

    private final CustomerPackageService customerPackageService;

    @PostMapping("/{customerPackageId}/transfer")
    public ApiResponse<CustomerPackageResponse> transfer(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerPackageId,
            @Valid @RequestBody TransferCustomerPackageRequest request
    ) {
        return ApiResponse.success(
                "Pass gói thành công",
                customerPackageService.transfer(
                        UUID.fromString(jwt.getSubject()),
                        customerPackageId,
                        request
                )
        );
    }
}
