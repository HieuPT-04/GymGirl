package com.gymgirl.backend.coach;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.RoleRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.branch.repository.BranchOperationSettingsRepository;
import com.gymgirl.backend.coach.dto.request.CreateCoachAvailabilityRequest;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.entity.CoachAvailability;
import com.gymgirl.backend.coach.mapper.CoachMapper;
import com.gymgirl.backend.coach.repository.CoachAvailabilityRepository;
import com.gymgirl.backend.coach.repository.CoachLeaveRepository;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.coach.service.CoachService;
import com.gymgirl.backend.config.properties.BookingProperties;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.services.AdminDirectChatService;
import com.gymgirl.backend.schedule.repository.ClassSessionRepository;
import com.gymgirl.backend.schedule.service.ScheduleWeekService;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalTime;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class CoachServiceTest {

    @Test
    void coachDeletesOwnAvailabilityWhileRegistrationWindowIsOpen() {
        CoachRepository coachRepository = mock(CoachRepository.class);
        CoachAvailabilityRepository availabilityRepository =
                mock(CoachAvailabilityRepository.class);
        AccessControlService accessControlService = mock(AccessControlService.class);
        ScheduleWeekService scheduleWeekService = mock(ScheduleWeekService.class);
        AuditLogService auditLogService = mock(AuditLogService.class);
        CoachMapper coachMapper = mock(CoachMapper.class);
        Coach coach = mock(Coach.class);
        UserAccount account = mock(UserAccount.class);
        CoachAvailability availability = mock(CoachAvailability.class);
        UUID actorId = UUID.randomUUID();
        UUID coachId = UUID.randomUUID();
        UUID branchId = UUID.randomUUID();
        UUID availabilityId = UUID.randomUUID();
        Instant startsAt = Instant.parse("2026-07-27T11:00:00Z");
        Instant endsAt = Instant.parse("2026-07-27T12:00:00Z");

        when(availabilityRepository.findById(availabilityId))
                .thenReturn(Optional.of(availability));
        when(availability.getCoachId()).thenReturn(coachId);
        when(availability.getStartsAt()).thenReturn(startsAt);
        when(availability.getEndsAt()).thenReturn(endsAt);
        when(coachRepository.findById(coachId)).thenReturn(Optional.of(coach));
        when(coach.getUserAccount()).thenReturn(account);
        when(account.getId()).thenReturn(actorId);
        when(coach.getBranchId()).thenReturn(branchId);
        when(scheduleWeekService.isPtAvailabilityOpen(
                org.mockito.ArgumentMatchers.eq(branchId),
                org.mockito.ArgumentMatchers.eq(startsAt),
                org.mockito.ArgumentMatchers.eq(endsAt),
                org.mockito.ArgumentMatchers.any()
        )).thenReturn(true);

        CoachService service = new CoachService(
                coachRepository,
                availabilityRepository,
                mock(CoachLeaveRepository.class),
                mock(UserAccountRepository.class),
                mock(RoleRepository.class),
                accessControlService,
                scheduleWeekService,
                mock(ClassSessionRepository.class),
                coachMapper,
                auditLogService,
                new ObjectMapper(),
                Clock.systemUTC(),
                mock(AdminDirectChatService.class),
                new BookingProperties(60, LocalTime.of(5, 0), LocalTime.of(22, 0)),
                mock(BranchOperationSettingsRepository.class)
        );

        service.deleteAvailability(actorId, availabilityId);

        verify(availabilityRepository).delete(availability);
        verify(auditLogService).append(
                org.mockito.ArgumentMatchers.argThat(event ->
                        event.action().equals("COACH_AVAILABILITY_DELETED")
                                && event.targetId().equals(availabilityId.toString())
                )
        );
    }

    @Test
    void rejectsDeletingAvailabilityUsedByAssignedClass() {
        CoachRepository coachRepository = mock(CoachRepository.class);
        CoachAvailabilityRepository availabilityRepository =
                mock(CoachAvailabilityRepository.class);
        ScheduleWeekService scheduleWeekService = mock(ScheduleWeekService.class);
        ClassSessionRepository classSessionRepository =
                mock(ClassSessionRepository.class);
        Coach coach = mock(Coach.class);
        UserAccount account = mock(UserAccount.class);
        CoachAvailability availability = mock(CoachAvailability.class);
        UUID actorId = UUID.randomUUID();
        UUID coachId = UUID.randomUUID();
        UUID branchId = UUID.randomUUID();
        UUID availabilityId = UUID.randomUUID();
        Instant startsAt = Instant.parse("2026-07-27T11:00:00Z");
        Instant endsAt = Instant.parse("2026-07-27T12:00:00Z");

        when(availabilityRepository.findById(availabilityId))
                .thenReturn(Optional.of(availability));
        when(availability.getCoachId()).thenReturn(coachId);
        when(availability.getStartsAt()).thenReturn(startsAt);
        when(availability.getEndsAt()).thenReturn(endsAt);
        when(coachRepository.findById(coachId)).thenReturn(Optional.of(coach));
        when(coach.getUserAccount()).thenReturn(account);
        when(account.getId()).thenReturn(actorId);
        when(coach.getBranchId()).thenReturn(branchId);
        when(scheduleWeekService.isPtAvailabilityOpen(
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any()
        )).thenReturn(true);
        when(classSessionRepository
                .existsByCoachIdAndStatusInAndStartsAtLessThanAndEndsAtGreaterThan(
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any(),
                        org.mockito.ArgumentMatchers.any()
                )).thenReturn(true);

        CoachService service = new CoachService(
                coachRepository,
                availabilityRepository,
                mock(CoachLeaveRepository.class),
                mock(UserAccountRepository.class),
                mock(RoleRepository.class),
                mock(AccessControlService.class),
                scheduleWeekService,
                classSessionRepository,
                mock(CoachMapper.class),
                mock(AuditLogService.class),
                new ObjectMapper(),
                Clock.systemUTC(),
                mock(AdminDirectChatService.class),
                new BookingProperties(60, LocalTime.of(5, 0), LocalTime.of(22, 0)),
                mock(BranchOperationSettingsRepository.class)
        );

        assertThatThrownBy(() ->
                service.deleteAvailability(actorId, availabilityId))
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(
                        ErrorCode.COACH_AVAILABILITY_HAS_ASSIGNED_CLASSES
                );
        verify(availabilityRepository, never()).delete(availability);
    }

    @Test
    void rejectsOverlappingAvailabilityForSameCoach() {
        CoachRepository coachRepository = mock(CoachRepository.class);
        CoachAvailabilityRepository availabilityRepository =
                mock(CoachAvailabilityRepository.class);
        Coach coach = mock(Coach.class);
        UserAccount account = mock(UserAccount.class);
        UUID actorId = UUID.randomUUID();
        UUID coachId = UUID.randomUUID();
        UUID branchId = UUID.randomUUID();
        Instant startsAt = Instant.parse("2026-07-27T11:00:00Z");
        Instant endsAt = Instant.parse("2026-07-27T12:00:00Z");

        when(coachRepository.findById(coachId)).thenReturn(Optional.of(coach));
        when(coach.getUserAccount()).thenReturn(account);
        when(account.getId()).thenReturn(actorId);
        when(coach.getBranchId()).thenReturn(branchId);
        when(availabilityRepository
                .existsByCoachIdAndStartsAtLessThanAndEndsAtGreaterThan(
                        coachId,
                        endsAt,
                        startsAt
                )).thenReturn(true);
        ScheduleWeekService scheduleWeekService = mock(ScheduleWeekService.class);
        when(scheduleWeekService.isPtAvailabilityOpen(
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any(),
                org.mockito.ArgumentMatchers.any()
        )).thenReturn(true);

        CoachService service = new CoachService(
                coachRepository,
                availabilityRepository,
                mock(CoachLeaveRepository.class),
                mock(UserAccountRepository.class),
                mock(RoleRepository.class),
                mock(AccessControlService.class),
                scheduleWeekService,
                mock(ClassSessionRepository.class),
                mock(CoachMapper.class),
                mock(AuditLogService.class),
                new ObjectMapper(),
                Clock.systemUTC(),
                mock(AdminDirectChatService.class),
                new BookingProperties(60, LocalTime.of(5, 0), LocalTime.of(22, 0)),
                mock(BranchOperationSettingsRepository.class)
        );

        assertThatThrownBy(() -> service.addAvailability(
                actorId,
                coachId,
                new CreateCoachAvailabilityRequest(startsAt, endsAt)
        ))
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.COACH_AVAILABILITY_OVERLAP);
        verify(availabilityRepository, never()).save(
                org.mockito.ArgumentMatchers.any()
        );
    }
}
