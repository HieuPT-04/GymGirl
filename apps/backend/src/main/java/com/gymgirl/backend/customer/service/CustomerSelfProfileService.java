package com.gymgirl.backend.customer.service;

import com.gymgirl.backend.assessment.dto.response.FinalAssessmentResponse;
import com.gymgirl.backend.assessment.mapper.FinalAssessmentMapper;
import com.gymgirl.backend.assessment.model.FinalAssessmentStatus;
import com.gymgirl.backend.assessment.repository.FinalAssessmentRepository;
import com.gymgirl.backend.customer.dto.response.CustomerResponse;
import com.gymgirl.backend.customer.dto.response.CustomerSelfProfileResponse;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.mapper.CustomerMapper;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.dto.response.CustomerPackageResponse;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.mapper.CustomerPackageMapper;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import java.util.EnumSet;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CustomerSelfProfileService {

    private static final EnumSet<CustomerPackageStatus> CURRENT_STATUSES = EnumSet.of(
            CustomerPackageStatus.ACTIVE,
            CustomerPackageStatus.PAUSED,
            CustomerPackageStatus.AWAITING_ASSESSMENT
    );

    private final CustomerRepository customerRepository;
    private final CustomerPackageRepository customerPackageRepository;
    private final CustomerMapper customerMapper;
    private final CustomerPackageMapper customerPackageMapper;
    private final FinalAssessmentRepository finalAssessmentRepository;
    private final FinalAssessmentMapper finalAssessmentMapper;

    @Transactional(readOnly = true)
    public CustomerSelfProfileResponse get(UUID userAccountId) {
        Customer customer = customerRepository.findByUserAccountId(userAccountId)
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        CustomerResponse customerResponse = customerMapper.toResponse(customer);
        List<CustomerPackage> customerPackages = customerPackageRepository
                .findAllByCustomerIdOrderByCreatedAtDesc(customer.getId());
        List<CustomerPackageResponse> packages = customerPackages
                .stream()
                .map(customerPackageMapper::toResponse)
                .toList();
        CustomerPackageResponse currentPackage = packages.stream()
                .filter(item -> CURRENT_STATUSES.contains(item.status()))
                .findFirst()
                .orElse(null);
        List<FinalAssessmentResponse> finalAssessments = customerPackages.stream()
                .flatMap(customerPackage -> finalAssessmentRepository
                        .findByCustomerPackageId(customerPackage.getId())
                        .filter(assessment -> assessment.getStatus()
                                == FinalAssessmentStatus.APPROVED)
                        .map(assessment -> finalAssessmentMapper.toResponse(
                                assessment,
                                customerPackage
                        ))
                        .stream())
                .toList();
        return new CustomerSelfProfileResponse(
                customerResponse,
                currentPackage,
                packages,
                finalAssessments
        );
    }
}
