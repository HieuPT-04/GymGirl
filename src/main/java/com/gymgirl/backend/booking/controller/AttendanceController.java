package com.gymgirl.backend.booking.controller;

import com.gymgirl.backend.booking.dto.request.RecordAttendanceRequest;
import com.gymgirl.backend.booking.dto.response.BookingResponse;
import com.gymgirl.backend.booking.service.AttendanceService;
import com.gymgirl.backend.common.api.ApiResponse;
import jakarta.validation.Valid;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/class-sessions/{classSessionId}/attendance")
@RequiredArgsConstructor
public class AttendanceController {

    private final AttendanceService attendanceService;

    @PutMapping("/{bookingId}")
    public ApiResponse<BookingResponse> record(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID classSessionId,
            @PathVariable UUID bookingId,
            @Valid @RequestBody RecordAttendanceRequest request
    ) {
        return ApiResponse.success(
                "Điểm danh thành công",
                attendanceService.record(
                        UUID.fromString(jwt.getSubject()),
                        classSessionId,
                        bookingId,
                        request.status()
                )
        );
    }
}
