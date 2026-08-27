package com.gymgirl.backend.customer.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.gymgirl.backend.access.model.RoleCode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.auth.entity.Role;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.RoleRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.common.util.PhoneNormalizer;
import com.gymgirl.backend.customer.dto.request.CreateCustomerRequest;
import com.gymgirl.backend.customer.dto.request.UpdateCustomerRequest;
import com.gymgirl.backend.customer.dto.response.CustomerResponse;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.mapper.CustomerMapper;
import com.gymgirl.backend.customer.model.CustomerStatus;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.room.services.AdminDirectChatService;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class CustomerService {

    private final CustomerRepository customerRepository;
    private final UserAccountRepository userAccountRepository;
    private final RoleRepository roleRepository;
    private final AccessControlService accessControlService;
    private final CustomerMapper customerMapper;
    private final AuditLogService auditLogService;
    private final ObjectMapper objectMapper;
    private final Clock clock;
    private final AdminDirectChatService adminDirectChatService;

    @Transactional
    public CustomerResponse create(UUID actorId, CreateCustomerRequest request) {
        accessControlService.requireAdminBranchAccess(actorId, request.branchId());
        String normalizedPhone = PhoneNormalizer.normalizeVietnamesePhone(request.phone());
        requirePhoneAvailable(normalizedPhone);

        Role userRole = roleRepository.findByCode(RoleCode.USER.name())
                .orElseThrow(() -> new IllegalStateException("USER role is not configured"));
        UserAccount account = new UserAccount(UUID.randomUUID(), normalizedPhone, userRole);
        userAccountRepository.save(account);

        Instant now = clock.instant();
        Customer customer = new Customer(
                UUID.randomUUID(),
                account,
                request.branchId(),
                request.fullName().trim(),
                request.dateOfBirth(),
                normalizeOptional(request.address()),
                normalizeOptional(request.medicalConditions()),
                normalizeOptional(request.injuryHistory()),
                normalizeOptional(request.healthNote()),
                now
        );
        CustomerResponse response = customerMapper.toResponse(
                customerRepository.save(customer)
        );
        adminDirectChatService.ensureDefaultAdminRooms(account.getId());
        appendAudit(actorId, customer, "CUSTOMER_CREATED", null, response, null);
        return response;
    }

    @Transactional(readOnly = true)
    public CustomerResponse get(UUID actorId, UUID customerId) {
        Customer customer = findAccessibleCustomer(actorId, customerId);
        return customerMapper.toResponse(customer);
    }

    @Transactional(readOnly = true)
    public Page<CustomerResponse> search(
            UUID actorId,
            UUID branchId,
            String query,
            CustomerStatus status,
            Pageable pageable
    ) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        // Keep the parameter typed as String even when the search box is empty.
        // Passing null to the JPQL CONCAT/LOWER expression makes PostgreSQL
        // infer a bytea parameter (lower(bytea)), causing GET /customers to fail.
        String normalizedQuery = StringUtils.hasText(query) ? query.trim() : "";
        return customerRepository.search(branchId, normalizedQuery, status, pageable)
                .map(customerMapper::toResponse);
    }

    @Transactional
    public CustomerResponse update(
            UUID actorId,
            UUID customerId,
            UpdateCustomerRequest request
    ) {
        requireAtLeastOneChange(request);
        Customer customer = findAccessibleCustomer(actorId, customerId);
        CustomerResponse before = customerMapper.toResponse(customer);

        if (request.phone() != null) {
            String normalizedPhone =
                    PhoneNormalizer.normalizeVietnamesePhone(request.phone());
            if (!normalizedPhone.equals(customer.getUserAccount().getNormalizedPhone())) {
                requirePhoneAvailable(normalizedPhone);
                customer.getUserAccount().changePhone(normalizedPhone);
            }
        }

        if (request.fullName() != null && !StringUtils.hasText(request.fullName())) {
            throw new AppException(ErrorCode.CUSTOMER_FULL_NAME_REQUIRED);
        }

        Instant now = clock.instant();
        customer.updateProfile(
                request.fullName() == null ? null : request.fullName().trim(),
                request.dateOfBirth(),
                normalizeOptional(request.address()),
                normalizeOptional(request.medicalConditions()),
                normalizeOptional(request.injuryHistory()),
                normalizeOptional(request.healthNote()),
                now
        );

        boolean statusChanged =
                request.status() != null && request.status() != customer.getStatus();
        if (request.status() != null) {
            customer.changeStatus(request.status(), now);
        }

        CustomerResponse after = customerMapper.toResponse(customer);
        appendAudit(
                actorId,
                customer,
                statusChanged ? "CUSTOMER_STATUS_CHANGED" : "CUSTOMER_UPDATED",
                before,
                after,
                normalizeOptional(request.reason())
        );
        return after;
    }

    private Customer findAccessibleCustomer(UUID actorId, UUID customerId) {
        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        accessControlService.requireAdminBranchAccess(actorId, customer.getHomeBranchId());
        return customer;
    }

    private void requirePhoneAvailable(String normalizedPhone) {
        if (userAccountRepository.existsByNormalizedPhone(normalizedPhone)) {
            throw new AppException(ErrorCode.PHONE_ALREADY_REGISTERED);
        }
    }

    private void requireAtLeastOneChange(UpdateCustomerRequest request) {
        if (request.phone() == null
                && request.fullName() == null
                && request.dateOfBirth() == null
                && request.address() == null
                && request.medicalConditions() == null
                && request.injuryHistory() == null
                && request.healthNote() == null
                && request.status() == null) {
            throw new AppException(ErrorCode.CUSTOMER_UPDATE_EMPTY);
        }
    }

    private void appendAudit(
            UUID actorId,
            Customer customer,
            String action,
            CustomerResponse before,
            CustomerResponse after,
            String reason
    ) {
        auditLogService.append(new AuditEvent(
                actorId,
                customer.getHomeBranchId(),
                action,
                "Customer",
                customer.getId().toString(),
                before == null ? null : objectMapper.valueToTree(before),
                objectMapper.valueToTree(after),
                reason
        ));
    }

    private String normalizeOptional(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
