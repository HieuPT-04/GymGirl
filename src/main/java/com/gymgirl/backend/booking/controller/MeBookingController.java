package com.gymgirl.backend.booking.controller;

import com.gymgirl.backend.booking.dto.request.CreateBookingRequest;
import com.gymgirl.backend.booking.dto.response.BookingResponse;
import com.gymgirl.backend.booking.service.BookingService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/me/bookings")
@RequiredArgsConstructor
public class MeBookingController {

    private final BookingService bookingService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BookingResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @Valid @RequestBody CreateBookingRequest request
    ) {
        return ApiResponse.created(
                "Đăng ký ca tập thành công",
                bookingService.create(actorId(jwt), request)
        );
    }

    @GetMapping
    public ApiResponse<List<BookingResponse>> listMine(
            @AuthenticationPrincipal Jwt jwt
    ) {
        return ApiResponse.success(bookingService.listMine(actorId(jwt)));
    }

    @DeleteMapping("/{bookingId}")
    public ApiResponse<BookingResponse> cancel(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID bookingId
    ) {
        return ApiResponse.success(
                "Hủy lịch thành công",
                bookingService.cancel(actorId(jwt), bookingId)
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
