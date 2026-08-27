package com.gymgirl.backend.booking.controller;

import com.gymgirl.backend.booking.dto.request.CreateBookingRequest;
import com.gymgirl.backend.booking.dto.request.RescheduleBookingRequest;
import com.gymgirl.backend.booking.dto.response.BookingResponse;
import com.gymgirl.backend.booking.service.BookingService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.validation.annotation.Validated;

@Validated
@RestController
@RequestMapping("/me/bookings")
@RequiredArgsConstructor
public class MeBookingController {

    private final BookingService bookingService;

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<BookingResponse> create(
            @AuthenticationPrincipal Jwt jwt,
            @RequestHeader("Idempotency-Key")
            @NotBlank @Size(max = 100) String idempotencyKey,
            @Valid @RequestBody CreateBookingRequest request
    ) {
        return ApiResponse.created(
                "Đăng ký ca tập thành công",
                bookingService.create(actorId(jwt), idempotencyKey, request)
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

    @PatchMapping("/{bookingId}/reschedule")
    public ApiResponse<BookingResponse> reschedule(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID bookingId,
            @RequestHeader("Idempotency-Key")
            @NotBlank @Size(max = 100) String idempotencyKey,
            @Valid @RequestBody RescheduleBookingRequest request
    ) {
        return ApiResponse.success(
                "Đổi lịch thành công",
                bookingService.reschedule(
                        actorId(jwt),
                        bookingId,
                        idempotencyKey,
                        request
                )
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
