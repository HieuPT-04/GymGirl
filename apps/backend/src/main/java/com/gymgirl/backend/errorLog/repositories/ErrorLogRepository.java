package com.gymgirl.backend.errorLog.repositories;

import com.gymgirl.backend.errorLog.entities.ErrorLog;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

public interface ErrorLogRepository
        extends JpaRepository<ErrorLog, UUID>, JpaSpecificationExecutor<ErrorLog> {
}
