package com.gymgirl.backend.schedule.repository;

import com.gymgirl.backend.schedule.entity.ClassCloseRequest;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClassCloseRequestRepository
        extends JpaRepository<ClassCloseRequest, UUID> {

    Optional<ClassCloseRequest> findByClassSessionId(UUID classSessionId);

    void deleteByClassSessionId(UUID classSessionId);
}
