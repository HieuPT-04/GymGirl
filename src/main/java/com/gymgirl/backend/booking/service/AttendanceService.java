package com.gymgirl.backend.booking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.booking.dto.response.BookingResponse;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.mapper.BookingMapper;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.model.ClassSessionStatus;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import java.time.Clock;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AttendanceService {

    private final ClassSessionRepository classSessionRepository;
    private final BookingRepository bookingRepository;
    private final CoachRepository coachRepository;
    private final AccessControlService accessControlService;
    private final BookingMapper bookingMapper;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public BookingResponse record(
            UUID actorId,
            UUID classSessionId,
            UUID bookingId,
            BookingStatus attendanceStatus
    ) {
        accessControlService.requireRole(actorId, RoleCode.PT);
        if (attendanceStatus != BookingStatus.CHECKED_IN
                && attendanceStatus != BookingStatus.NO_SHOW) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Điểm danh chỉ nhận CHECKED_IN hoặc NO_SHOW"
            );
        }
        Coach coach = coachRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        ClassSession session = classSessionRepository
                .findByIdForUpdate(classSessionId)
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        if (!coach.getId().equals(session.getCoachId())) {
            throw new AppException(ErrorCode.ACCESS_DENIED);
        }
        if (session.getStatus() != ClassSessionStatus.PUBLISHED
                && session.getStatus() != ClassSessionStatus.IN_PROGRESS) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Lớp không ở trạng thái cho phép điểm danh"
            );
        }

        Booking booking = bookingRepository.findByIdForUpdate(bookingId)
                .filter(value -> classSessionId.equals(value.getClassSessionId()))
                .orElseThrow(() -> new AppException(ErrorCode.RESOURCE_NOT_FOUND));
        if (booking.getStatus() == attendanceStatus) {
            return bookingMapper.toResponse(booking);
        }
        if (booking.getStatus() != BookingStatus.ASSIGNED) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Booking đã được xử lý hoặc không thể điểm danh"
            );
        }

        BookingResponse before = bookingMapper.toResponse(booking);
        booking.recordAttendance(attendanceStatus, clock.instant());
        BookingResponse response = bookingMapper.toResponse(booking);
        auditLogService.append(new AuditEvent(
                actorId,
                booking.getBranchId(),
                attendanceStatus == BookingStatus.CHECKED_IN
                        ? "BOOKING_CHECKED_IN"
                        : "BOOKING_NO_SHOW",
                "Booking",
                booking.getId().toString(),
                objectMapper.valueToTree(before),
                objectMapper.valueToTree(response),
                null
        ));
        return response;
    }

    @Transactional(readOnly = true)
    public boolean allProcessed(UUID classSessionId) {
        return !bookingRepository.existsByClassSessionIdAndStatus(
                classSessionId,
                BookingStatus.ASSIGNED
        );
    }
}
