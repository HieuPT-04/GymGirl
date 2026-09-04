package com.gymgirl.backend.membership.repository;

import com.gymgirl.backend.membership.entity.PackageTransfer;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PackageTransferRepository
        extends JpaRepository<PackageTransfer, UUID> {
}
