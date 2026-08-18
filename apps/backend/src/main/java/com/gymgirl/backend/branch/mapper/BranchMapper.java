package com.gymgirl.backend.branch.mapper;

import com.gymgirl.backend.branch.dto.response.BranchResponse;
import com.gymgirl.backend.branch.entity.GymBranch;
import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface BranchMapper {

    BranchResponse toResponse(GymBranch branch);
}
