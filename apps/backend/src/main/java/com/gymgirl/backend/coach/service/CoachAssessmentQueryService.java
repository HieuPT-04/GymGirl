package com.gymgirl.backend.coach.service;

import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.assessment.entity.FinalAssessment;
import com.gymgirl.backend.assessment.mapper.FinalAssessmentMapper;
import com.gymgirl.backend.assessment.repository.FinalAssessmentRepository;
import com.gymgirl.backend.assessment.dto.response.FinalAssessmentQueueResponse;
import com.gymgirl.backend.coach.entity.Coach;
import com.gymgirl.backend.coach.repository.CoachRepository;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.mapper.CustomerPackageMapper;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Repository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CoachAssessmentQueryService {

    private final CoachRepository coachRepository;
    private final CustomerPackageRepository customerPackageRepository;
    private final CustomerRepository customerRepository;
    private final FinalAssessmentRepository finalAssessmentRepository;
    private final CustomerPackageMapper customerPackageMapper;
    private final FinalAssessmentMapper finalAssessmentMapper;
    private final AccessControlService accessControlService;

    @Transactional(readOnly = true)
    public List<FinalAssessmentQueueResponse> get(UUID actorId) {
        accessControlService.requireRole(actorId, RoleCode.PT);
        Coach coach = coachRepository.findByUserAccountId(actorId)
                .orElseThrow(() -> new AppException(ErrorCode.COACH_NOT_FOUND));
        return customerPackageRepository
                .findAllByBranchIdOrderByUpdatedAtDesc(coach.getBranchId())
                .stream()
                .filter(customerPackage -> customerPackage.getStatus()
                        == CustomerPackageStatus.AWAITING_ASSESSMENT
                        || finalAssessmentRepository.existsByCustomerPackageId(
                                customerPackage.getId()
                        ))
                .filter(customerPackage -> eligible(coach, customerPackage))
                .map(this::response)
                .toList();
    }

    private boolean eligible(Coach coach, CustomerPackage customerPackage) {
        return finalAssessmentRepository.findByCustomerPackageId(customerPackage.getId())
                .map(assessment -> assessment.getAssignedCoachId() == null
                        || assessment.getAssignedCoachId().equals(coach.getId()))
                .orElseGet(() -> coachRepository.isLastSessionCoach(
                        coach.getId(),
                        customerPackage.getId()
                ));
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
