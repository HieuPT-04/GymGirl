package com.gymgirl.backend.customer.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.customer.dto.request.CreateCustomerRequest;
import com.gymgirl.backend.customer.dto.request.UpdateCustomerRequest;
import com.gymgirl.backend.customer.dto.response.CustomerResponse;
import com.gymgirl.backend.customer.model.CustomerStatus;
import com.gymgirl.backend.customer.service.CustomerService;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/customers")
@RequiredArgsConstructor
public class CustomerController {

    private final CustomerService customerService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<CustomerResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateCustomerRequest request
    ) {
        CustomerResponse response = customerService.create(actorId(jwt), request);
        return ApiResponse.created("Tạo khách hàng thành công", response);
    }

    @GetMapping("/{customerId}")
    public ApiResponse<CustomerResponse> get(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerId
    ) {
        return ApiResponse.success(customerService.get(actorId(jwt), customerId));
    }

    @GetMapping
    public ApiResponse<Page<CustomerResponse>> search(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId,
            @RequestParam(required = false) String query,
            @RequestParam(required = false) CustomerStatus status,
            Pageable pageable
    ) {
        return ApiResponse.success(
                customerService.search(actorId(jwt), branchId, query, status, pageable)
        );
    }

    @PatchMapping("/{customerId}")
    public ApiResponse<CustomerResponse> update(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID customerId,
            @Valid @RequestBody UpdateCustomerRequest request
    ) {
        return ApiResponse.success(
                "Cập nhật khách hàng thành công",
                customerService.update(actorId(jwt), customerId, request)
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
