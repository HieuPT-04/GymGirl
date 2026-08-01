package com.gymgirl.backend.booking.controller;

import com.gymgirl.backend.booking.dto.response.BookingDemandResponse;
import com.gymgirl.backend.booking.service.BookingDemandService;
import com.gymgirl.backend.common.api.ApiResponse;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/booking-demands")
@RequiredArgsConstructor
public class BookingDemandController {

    private final BookingDemandService bookingDemandService;

    @GetMapping
    public ApiResponse<List<BookingDemandResponse>> summarize(
            @AuthenticationPrincipal Jwt jwt,
            @RequestParam UUID branchId,
            @RequestParam UUID scheduleWeekId
    ) {
        return ApiResponse.success(bookingDemandService.summarize(
                UUID.fromString(jwt.getSubject()),
                branchId,
                scheduleWeekId
        ));
    }
}
