package com.gymgirl.backend.booking.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.booking.entity.Booking;
import com.gymgirl.backend.booking.mapper.BookingMapper;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingRepository;
import java.time.Clock;
import java.time.Instant;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class BookingExpirationService {

    private final BookingRepository bookingRepository;
    private final BookingMapper bookingMapper;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public int expireDueBookings() {
        Instant now = clock.instant();
        var dueBookings = bookingRepository
                .findAllByStatusAndClassSessionIdIsNullAndEndsAtLessThanEqualOrderByEndsAtAsc(
                        BookingStatus.REGISTERED,
                        now
                );
        for (Booking booking : dueBookings) {
            var before = bookingMapper.toResponse(booking);
            booking.expire(now);
            var after = bookingMapper.toResponse(booking);
            auditLogService.append(new AuditEvent(
                    null,
                    booking.getBranchId(),
                    "BOOKING_EXPIRED",
                    "Booking",
                    booking.getId().toString(),
                    objectMapper.valueToTree(before),
                    objectMapper.valueToTree(after),
                    "Ca tập đã qua nhưng chưa được phân lớp/PT"
            ));
        }
        return dueBookings.size();
    }
}
