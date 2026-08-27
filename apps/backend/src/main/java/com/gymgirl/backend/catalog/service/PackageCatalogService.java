package com.gymgirl.backend.catalog.service;

import com.gymgirl.backend.catalog.dto.request.UpsertPackagePlanRequest;
import com.gymgirl.backend.catalog.entity.PackagePlan;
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

    @Transactional(readOnly = true)
    public List<PackagePlanResponse> listAllForAdmin() {
        return packagePlanRepository.findAllByOrderByDisplayOrderAsc()
                .stream()
                .map(packagePlanMapper::toResponse)
                .toList();
    }

    @Transactional
    public PackagePlanResponse create(UpsertPackagePlanRequest request) {
        String code = normalizeCode(request.code());
        if (packagePlanRepository.existsByCode(code)) {
            throw new AppException(ErrorCode.PACKAGE_PLAN_CODE_ALREADY_EXISTS);
        }
        PackagePlan plan = new PackagePlan(
                code,
                request.name().trim(),
                request.priceVnd(),
                request.capacity(),
                request.totalSessions(),
                request.displayOrder(),
                request.active() ? PackagePlanStatus.ACTIVE : PackagePlanStatus.INACTIVE
        );
        return packagePlanMapper.toResponse(packagePlanRepository.save(plan));
    }

    @Transactional
    public PackagePlanResponse update(UUID packagePlanId, UpsertPackagePlanRequest request) {
        PackagePlan plan = packagePlanRepository.findById(packagePlanId)
                .orElseThrow(() -> new AppException(ErrorCode.PACKAGE_PLAN_NOT_FOUND));
        String code = normalizeCode(request.code());
        if (packagePlanRepository.existsByCodeAndIdNot(code, packagePlanId)) {
            throw new AppException(ErrorCode.PACKAGE_PLAN_CODE_ALREADY_EXISTS);
        }
        plan.update(
                code,
                request.name().trim(),
                request.priceVnd(),
                request.capacity(),
                request.totalSessions(),
                request.displayOrder(),
                request.active() ? PackagePlanStatus.ACTIVE : PackagePlanStatus.INACTIVE
        );
        return packagePlanMapper.toResponse(plan);
    }

    @Transactional
    public void deactivate(UUID packagePlanId) {
        PackagePlan plan = packagePlanRepository.findById(packagePlanId)
                .orElseThrow(() -> new AppException(ErrorCode.PACKAGE_PLAN_NOT_FOUND));
        plan.deactivate();
    }

    private String normalizeCode(String code) {
        return code.trim().toUpperCase();
    }
}
