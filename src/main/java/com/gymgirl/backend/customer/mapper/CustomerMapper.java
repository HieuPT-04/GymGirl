package com.gymgirl.backend.customer.mapper;

import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import com.gymgirl.backend.customer.dto.response.CustomerResponse;
import com.gymgirl.backend.customer.dto.response.HealthProfileResponse;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.entity.HealthProfile;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(config = CentralMapperConfig.class)
public interface CustomerMapper {

    @Mapping(target = "userAccountId", source = "userAccount.id")
    @Mapping(target = "branchId", source = "homeBranchId")
    @Mapping(target = "phone", source = "userAccount.normalizedPhone")
    CustomerResponse toResponse(Customer customer);

    HealthProfileResponse toResponse(HealthProfile healthProfile);
}
