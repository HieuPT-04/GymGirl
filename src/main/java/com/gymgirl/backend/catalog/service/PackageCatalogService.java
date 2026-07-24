package com.gymgirl.backend.catalog.service;

import com.gymgirl.backend.catalog.dto.response.PackagePlanResponse;
import com.gymgirl.backend.catalog.mapper.PackagePlanMapper;
import com.gymgirl.backend.catalog.model.PackagePlanStatus;
import com.gymgirl.backend.catalog.repository.PackagePlanRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class PackageCatalogService {

    private final PackagePlanRepository packagePlanRepository;
    private final PackagePlanMapper packagePlanMapper;

    @Transactional(readOnly = true)
    public List<PackagePlanResponse> listActive() {
        return packagePlanRepository
                .findAllByStatusOrderByDisplayOrderAsc(PackagePlanStatus.ACTIVE)
                .stream()
                .map(packagePlanMapper::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PackagePlanResponse getActive(UUID packagePlanId) {
        return packagePlanRepository
                .findByIdAndStatus(packagePlanId, PackagePlanStatus.ACTIVE)
                .map(packagePlanMapper::toResponse)
                .orElseThrow(() -> new AppException(ErrorCode.PACKAGE_PLAN_NOT_FOUND));
    }
}
