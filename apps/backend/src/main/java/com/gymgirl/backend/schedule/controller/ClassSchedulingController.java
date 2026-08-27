package com.gymgirl.backend.schedule.controller;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.schedule.dto.request.AssignCoachRequest;
import com.gymgirl.backend.schedule.dto.request.CreateClassSessionsRequest;
import com.gymgirl.backend.schedule.dto.request.CreateSupplementalClassSessionRequest;
import com.gymgirl.backend.schedule.dto.response.ClassSessionResponse;
import com.gymgirl.backend.schedule.dto.response.PublishScheduleResponse;
import com.gymgirl.backend.schedule.service.ClassSchedulingService;
import com.gymgirl.backend.schedule.service.SchedulePublicationService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping
@RequiredArgsConstructor
public class ClassSchedulingController {

    private final ClassSchedulingService classSchedulingService;
    private final SchedulePublicationService schedulePublicationService;

    @PostMapping("/schedule-weeks/{scheduleWeekId}/sessions")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<List<ClassSessionResponse>> createSessions(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID scheduleWeekId,
            @Valid @RequestBody CreateClassSessionsRequest request
    ) {
        return ApiResponse.created(
                "Mở lớp thành công",
                classSchedulingService.createSessions(
                        actorId(jwt),
                        scheduleWeekId,
                        request
                )
        );
    }

    @PostMapping("/schedule-weeks/{scheduleWeekId}/supplemental-sessions")
    @ResponseStatus(HttpStatus.CREATED)
    public ApiResponse<ClassSessionResponse> createSupplementalSession(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID scheduleWeekId,
            @RequestHeader("Idempotency-Key")
            @NotBlank @Size(max = 100) String idempotencyKey,
            @Valid @RequestBody CreateSupplementalClassSessionRequest request
    ) {
        return ApiResponse.created(
                "Mở lớp bổ sung thành công",
                classSchedulingService.createSupplementalSession(
                        actorId(jwt),
                        scheduleWeekId,
                        idempotencyKey,
                        request
                )
        );
    }

    @PutMapping("/class-sessions/{classSessionId}/coach")
    public ApiResponse<ClassSessionResponse> assignCoach(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID classSessionId,
            @Valid @RequestBody AssignCoachRequest request
    ) {
        return ApiResponse.success(
                "Xếp PT thành công",
                classSchedulingService.assignCoach(
                        actorId(jwt),
                        classSessionId,
                        request.coachId()
                )
        );
    }

    @DeleteMapping("/class-sessions/{classSessionId}/coach")
    public ApiResponse<ClassSessionResponse> unassignCoach(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID classSessionId
    ) {
        return ApiResponse.success(
                "Đã gỡ PT khỏi lớp",
                classSchedulingService.unassignCoach(
                        actorId(jwt),
                        classSessionId
                )
        );
    }

    @PostMapping("/schedule-weeks/{scheduleWeekId}/publish")
    public ApiResponse<PublishScheduleResponse> publish(
            @AuthenticationPrincipal Jwt jwt,
            @PathVariable UUID scheduleWeekId,
            @RequestHeader("Idempotency-Key")
            @NotBlank @Size(max = 100) String idempotencyKey
    ) {
        return ApiResponse.success(
                "Công bố lịch thành công",
                schedulePublicationService.publish(
                        actorId(jwt),
                        scheduleWeekId,
                        idempotencyKey
                )
        );
    }

    private UUID actorId(Jwt jwt) {
        return UUID.fromString(jwt.getSubject());
    }
}
