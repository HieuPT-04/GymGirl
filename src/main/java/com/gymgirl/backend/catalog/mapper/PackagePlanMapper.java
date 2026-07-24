package com.gymgirl.backend.catalog.mapper;

import com.gymgirl.backend.catalog.dto.response.PackagePlanResponse;
import com.gymgirl.backend.catalog.entity.PackagePlan;
import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface PackagePlanMapper {

    PackagePlanResponse toResponse(PackagePlan packagePlan);
}
