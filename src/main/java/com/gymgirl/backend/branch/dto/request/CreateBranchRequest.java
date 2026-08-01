package com.gymgirl.backend.branch.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CreateBranchRequest(
        @NotBlank
        @Size(max = 50)
        @Pattern(regexp = "^[A-Za-z0-9_-]+$")
        String code,
        @NotBlank @Size(max = 150) String name,
        @Size(max = 255) String address,
        @Size(max = 20) String phone
) {
}
