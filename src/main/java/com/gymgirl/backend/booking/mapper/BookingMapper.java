package com.gymgirl.backend.booking.mapper;

import com.gymgirl.backend.booking.dto.response.BookingResponse;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import org.mapstruct.Mapper;

@Mapper(config = CentralMapperConfig.class)
public interface BookingMapper {

    BookingResponse toResponse(Booking booking);
}
