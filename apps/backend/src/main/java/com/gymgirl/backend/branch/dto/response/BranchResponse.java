package com.gymgirl.backend.branch.dto.response;

import com.gymgirl.backend.branch.model.BranchStatus;
import java.util.UUID;

public record BranchResponse(
        UUID id,
        String code,
        String name,
        String address,
        String phone,
        BranchStatus status
) {
}
