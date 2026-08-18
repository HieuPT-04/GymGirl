package com.gymgirl.backend.config;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.context.annotation.Profile;
import org.springframework.data.domain.Pageable;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

@RestController
@Profile("api-contract-test")
class ApiContractTestController {

    @GetMapping("/test/page-size")
    int pageSize(Pageable pageable) {
        return pageable.getPageSize();
    }

    @PostMapping("/test/validation")
    String validate(@Valid @RequestBody ValidationRequest request) {
        return request.name();
    }

    record ValidationRequest(@NotBlank String name) {
    }
}
