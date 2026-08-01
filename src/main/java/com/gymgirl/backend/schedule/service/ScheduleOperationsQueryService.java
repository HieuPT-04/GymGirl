package com.gymgirl.backend.schedule.service;

import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.schedule.dto.response.AdminBookingResponse;
import com.gymgirl.backend.schedule.dto.response.ClassSessionResponse;
import com.gymgirl.backend.schedule.dto.response.ScheduleOperationsResponse;
import com.gymgirl.backend.schedule.entity.ClassSession;
import com.gymgirl.backend.schedule.entity.ScheduleWeek;
import com.gymgirl.backend.schedule.mapper.ScheduleWeekMapper;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.repository.ScheduleWeekRepository;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ScheduleOperationsQueryService {

    private final ScheduleWeekRepository scheduleWeekRepository;
    private final ClassSessionRepository classSessionRepository;
    private final BookingRepository bookingRepository;
    private final ScheduleWeekMapper scheduleWeekMapper;
    private final AccessControlService accessControlService;

    @Transactional(readOnly = true)
    public ScheduleOperationsResponse get(UUID actorId, UUID scheduleWeekId) {
        ScheduleWeek week = scheduleWeekRepository.findById(scheduleWeekId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.SCHEDULE_WEEK_NOT_FOUND
                ));
        accessControlService.requireAdminBranchAccess(actorId, week.getBranchId());

        var sessions = classSessionRepository
                .findAllByScheduleWeekIdOrderByStartsAtAscPlanCodeAsc(scheduleWeekId)
                .stream()
                .map(this::sessionResponse)
                .toList();
        var bookings = bookingRepository
                .findAllByScheduleWeekIdOrderByStartsAtAscCreatedAtAsc(scheduleWeekId)
                .stream()
                .map(this::bookingResponse)
                .toList();
        return new ScheduleOperationsResponse(
                scheduleWeekMapper.toResponse(week),
                sessions,
                bookings
        );
    }

    private ClassSessionResponse sessionResponse(ClassSession session) {
        return new ClassSessionResponse(
                session.getId(),
                session.getScheduleWeekId(),
                session.getBranchId(),
                session.getCoachId(),
                session.getPlanCode(),
                session.getCapacity(),
                session.getStartsAt(),
                session.getEndsAt(),
                session.getStatus(),
                bookingRepository.countOccupyingByClassSessionId(session.getId())
        );
    }

    private AdminBookingResponse bookingResponse(Booking booking) {
        return new AdminBookingResponse(
                booking.getId(),
                booking.getScheduleWeekId(),
                booking.getCustomerId(),
                booking.getCustomerPackageId(),
                booking.getBranchId(),
                booking.getClassSessionId(),
                booking.getPlanCode(),
                booking.getPlanCapacity(),
                booking.getStartsAt(),
                booking.getEndsAt(),
                booking.getStatus()
        );
    }
}
