package com.gymgirl.backend.coach.repository;

import com.gymgirl.backend.coach.entity.CoachChangeRequest;
import com.gymgirl.backend.coach.model.CoachChangeRequestStatus;
import com.gymgirl.backend.coach.model.CoachChangeRequestType;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface CoachChangeRequestRepository
        extends JpaRepository<CoachChangeRequest, UUID> {

    boolean existsByCoachIdAndRequestTypeAndStatus(
            UUID coachId,
            CoachChangeRequestType requestType,
            CoachChangeRequestStatus status
    );

    List<CoachChangeRequest> findAllByCoachIdOrderByCreatedAtDesc(UUID coachId);

    List<CoachChangeRequest>
            findAllByBranchIdOrderByCreatedAtDesc(UUID branchId);

    Optional<CoachChangeRequest> findByIdAndStatus(
            UUID id,
            CoachChangeRequestStatus status
    );
}
