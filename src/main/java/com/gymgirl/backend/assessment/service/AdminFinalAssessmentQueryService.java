package com.gymgirl.backend.assessment.service;

import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.assessment.dto.response.FinalAssessmentQueueResponse;
import com.gymgirl.backend.assessment.entity.FinalAssessment;
import com.gymgirl.backend.assessment.mapper.FinalAssessmentMapper;
import com.gymgirl.backend.assessment.repository.FinalAssessmentRepository;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.mapper.CustomerPackageMapper;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AdminFinalAssessmentQueryService {

    private final CustomerPackageRepository customerPackageRepository;
    private final CustomerRepository customerRepository;
    private final FinalAssessmentRepository finalAssessmentRepository;
    private final CustomerPackageMapper customerPackageMapper;
    private final FinalAssessmentMapper finalAssessmentMapper;
    private final AccessControlService accessControlService;

    @Transactional(readOnly = true)
    public List<FinalAssessmentQueueResponse> get(UUID actorId, UUID branchId) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        return customerPackageRepository.findAllByBranchIdOrderByUpdatedAtDesc(branchId)
                .stream()
                .filter(customerPackage -> customerPackage.getStatus()
                        == CustomerPackageStatus.AWAITING_ASSESSMENT
                        || finalAssessmentRepository.existsByCustomerPackageId(
                                customerPackage.getId()
                        ))
                .map(this::response)
                .toList();
    }

    private FinalAssessmentQueueResponse response(CustomerPackage customerPackage) {
        FinalAssessment assessment = finalAssessmentRepository
                .findByCustomerPackageId(customerPackage.getId())
                .orElse(null);
        return new FinalAssessmentQueueResponse(
                customerPackage.getCustomerId(),
                customerRepository.findById(customerPackage.getCustomerId())
                        .map(customer -> customer.getFullName())
                        .orElse("Khách hàng"),
                customerPackageMapper.toResponse(customerPackage),
                assessment == null
                        ? null
                        : finalAssessmentMapper.toResponse(
                                assessment,
                                customerPackage
                        )
        );
    }
}
