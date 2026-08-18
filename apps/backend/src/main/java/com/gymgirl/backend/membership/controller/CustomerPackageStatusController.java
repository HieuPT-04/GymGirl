package com.gymgirl.backend.membership.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.membership.dto.request.ChangeCustomerPackageStatusRequest;
import com.gymgirl.backend.membership.dto.response.CustomerPackageResponse;
import com.gymgirl.backend.membership.service.CustomerPackageService;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/customer-packages")
@RequiredArgsConstructor
public class CustomerPackageStatusController {

    private final CustomerPackageService customerPackageService;

    @PatchMapping("/{customerPackageId}/status")
    public ApiResponse<CustomerPackageResponse> changeStatus(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerPackageId,
            @Valid @RequestBody ChangeCustomerPackageStatusRequest request
    ) {
        return ApiResponse.success(
                "Cập nhật trạng thái gói thành công",
                customerPackageService.changeStatus(
                        UUID.fromString(jwt.getSubject()),
                        customerPackageId,
                        request.status(),
                        request.reason()
                )
        );
    }
}
