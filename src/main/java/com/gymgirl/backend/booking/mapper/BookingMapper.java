package com.gymgirl.backend.booking.mapper;

import com.gymgirl.backend.booking.dto.response.BookingResponse;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(config = CentralMapperConfig.class)
public interface BookingMapper {

    @Mapping(target = "coachId", ignore = true)
    @Mapping(target = "coachName", ignore = true)
    BookingResponse toResponse(Booking booking);
}
