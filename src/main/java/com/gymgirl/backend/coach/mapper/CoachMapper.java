package com.gymgirl.backend.coach.mapper;

import com.gymgirl.backend.coach.dto.response.CoachResponse;
import com.gymgirl.backend.coach.dto.response.CoachTimeRangeResponse;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.entity.CoachAvailability;
import com.gymgirl.backend.coach.entity.CoachLeave;
import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(config = CentralMapperConfig.class)
public interface CoachMapper {

    @Mapping(target = "userAccountId", source = "userAccount.id")
    @Mapping(target = "phone", source = "userAccount.normalizedPhone")
    CoachResponse toResponse(Coach coach);

    @Mapping(target = "type", constant = "AVAILABLE")
    @Mapping(target = "reason", ignore = true)
    CoachTimeRangeResponse toResponse(CoachAvailability availability);

    @Mapping(target = "type", constant = "LEAVE")
    CoachTimeRangeResponse toResponse(CoachLeave leave);
}
