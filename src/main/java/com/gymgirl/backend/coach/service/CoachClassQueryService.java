package com.gymgirl.backend.coach.service;

import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.coach.dto.response.CoachClassBookingResponse;
import com.gymgirl.backend.coach.dto.response.CoachClassResponse;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CoachClassQueryService {

    private final CoachRepository coachRepository;
    private final ClassSessionRepository classSessionRepository;
    private final BookingRepository bookingRepository;
    private final CustomerRepository customerRepository;
    private final AccessControlService accessControlService;

    @Transactional(readOnly = true)
    public List<CoachClassResponse> get(
            UUID actorId,
            Instant from,
            Instant to
    ) {
        accessControlService.requireRole(actorId, RoleCode.PT);
        Coach coach = coachRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        return classSessionRepository
                .findAllByCoachIdAndStartsAtGreaterThanEqualAndStartsAtLessThanOrderByStartsAtAsc(
                        coach.getId(),
                        from,
                        to
                )
                .stream()
                .map(session -> new CoachClassResponse(
                        session.getId(),
                        session.getScheduleWeekId(),
                        session.getPlanCode(),
                        session.getCapacity(),
                        session.getStartsAt(),
                        session.getEndsAt(),
                        session.getStatus(),
                        bookingRepository
                                .findAllByClassSessionIdOrderByCreatedAtAsc(session.getId())
                                .stream()
                                .map(booking -> new CoachClassBookingResponse(
                                        booking.getId(),
                                        booking.getCustomerId(),
                                        booking.getCustomerPackageId(),
                                        customerRepository.findById(booking.getCustomerId())
                                                .map(customer -> customer.getFullName())
                                                .orElse("Khách hàng"),
                                        booking.getStatus()
                                ))
                                .toList()
                ))
                .toList();
    }
}
