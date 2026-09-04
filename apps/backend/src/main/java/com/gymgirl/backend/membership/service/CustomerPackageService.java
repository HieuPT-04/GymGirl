package com.gymgirl.backend.membership.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.audit.model.AuditEvent;
import com.gymgirl.backend.audit.service.AuditLogService;
import com.gymgirl.backend.auth.entity.Role;
import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.auth.repository.RoleRepository;
import com.gymgirl.backend.auth.repository.UserAccountRepository;
import com.gymgirl.backend.booking.model.BookingStatus;
import com.gymgirl.backend.booking.repository.BookingRepository;
import com.gymgirl.backend.catalog.entity.PackagePlan;
import com.gymgirl.backend.catalog.model.PackagePlanStatus;
import com.gymgirl.backend.catalog.repository.PackagePlanRepository;
import com.gymgirl.backend.common.util.PhoneNormalizer;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.model.CustomerStatus;
import com.gymgirl.backend.customer.repository.CustomerRepository;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.membership.dto.request.CreateCustomerPackageRequest;
import com.gymgirl.backend.membership.dto.request.InitialMeasurementRequest;
import com.gymgirl.backend.membership.dto.request.TrainingGoalRequest;
import com.gymgirl.backend.membership.dto.request.TransferCustomerPackageRequest;
import com.gymgirl.backend.membership.dto.response.CustomerPackageResponse;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.entity.PackageTransfer;
import com.gymgirl.backend.membership.mapper.CustomerPackageMapper;
import com.gymgirl.backend.membership.model.CustomerPackageStatus;
import com.gymgirl.backend.membership.repository.PackageTransferRepository;
import com.gymgirl.backend.membership.repository.CustomerPackageRepository;
import com.gymgirl.backend.notification.service.UserNotificationService;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Clock;
import java.time.Instant;
import java.util.EnumSet;
import java.util.HexFormat;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class CustomerPackageService {

    private static final EnumSet<CustomerPackageStatus> CURRENT_STATUSES =
            EnumSet.of(
                    CustomerPackageStatus.ACTIVE,
                    CustomerPackageStatus.PAUSED,
                    CustomerPackageStatus.AWAITING_ASSESSMENT
            );

    private final CustomerPackageRepository customerPackageRepository;
    private final PackageTransferRepository packageTransferRepository;
    private final BookingRepository bookingRepository;
    private final CustomerRepository customerRepository;
    private final UserAccountRepository userAccountRepository;
    private final RoleRepository roleRepository;
    private final PackagePlanRepository packagePlanRepository;
    private final AccessControlService accessControlService;
    private final CustomerPackageMapper customerPackageMapper;
    private final AuditLogService auditLogService;
    private final UserNotificationService notificationService;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    @Transactional
    public CustomerPackageResponse create(
            UUID actorId,
            UUID customerId,
            String idempotencyKey,
            CreateCustomerPackageRequest request
    ) {
        String normalizedKey = idempotencyKey.trim();
        String fingerprint = fingerprint(customerId, request);
        CustomerPackage existing = customerPackageRepository
                .findByIdempotencyKey(normalizedKey)
                .orElse(null);
        if (existing != null) {
            return resolveExisting(actorId, customerId, fingerprint, existing);
        }

        Customer customer = customerRepository.findByIdForUpdate(customerId)
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        accessControlService.requireAdminBranchAccess(
                actorId,
                customer.getHomeBranchId()
        );
        existing = customerPackageRepository
                .findByIdempotencyKey(normalizedKey)
                .orElse(null);
        if (existing != null) {
            return resolveExisting(actorId, customerId, fingerprint, existing);
        }
        if (customer.getStatus() != CustomerStatus.ACTIVE) {
            throw new AppException(ErrorCode.CUSTOMER_INACTIVE);
        }
        if (customerPackageRepository.existsByCustomerIdAndStatusIn(
                customerId,
                CURRENT_STATUSES
        )) {
            throw new AppException(ErrorCode.CUSTOMER_PACKAGE_ALREADY_ACTIVE);
        }

        PackagePlan plan = packagePlanRepository
                .findByIdAndStatus(request.packagePlanId(), PackagePlanStatus.ACTIVE)
                .orElseThrow(() -> new AppException(ErrorCode.PACKAGE_PLAN_NOT_FOUND));
        if (request.amountVnd() != plan.getPriceVnd()) {
            throw new AppException(ErrorCode.PACKAGE_PAYMENT_AMOUNT_MISMATCH);
        }
        requireGoal(request.goal());

        Instant now = clock.instant();
        CustomerPackage customerPackage = new CustomerPackage(
                UUID.randomUUID(),
                customerId,
                customer.getHomeBranchId(),
                plan,
                normalizedKey,
                fingerprint,
                actorId,
                request.paymentMethod(),
                normalizeOptional(request.paymentReference()),
                measurementValues(request.initialMeasurement()),
                goalValues(request.goal()),
                now
        );
        CustomerPackage saved = customerPackageRepository.save(customerPackage);
        CustomerPackageResponse response = customerPackageMapper.toResponse(saved);
        appendAudits(actorId, saved, response);
        notifyPackagePurchased(customer, saved, response);
        return response;
    }

    private CustomerPackageResponse resolveExisting(
            UUID actorId,
            UUID customerId,
            String fingerprint,
            CustomerPackage existing
    ) {
        accessControlService.requireAdminBranchAccess(
                actorId,
                existing.getBranchId()
        );
        if (!existing.getCustomerId().equals(customerId)
                || !existing.getRequestFingerprint().equals(fingerprint)) {
            throw new AppException(
                    ErrorCode.PACKAGE_PURCHASE_IDEMPOTENCY_CONFLICT
            );
        }
        return customerPackageMapper.toResponse(existing);
    }

    @Transactional(readOnly = true)
    public List<CustomerPackageResponse> list(UUID actorId, UUID customerId) {
        Customer customer = customerRepository.findById(customerId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CUSTOMER_PACKAGE_NOT_FOUND
                ));
        accessControlService.requireAdminBranchAccess(
                actorId,
                customer.getHomeBranchId()
        );
        return customerPackageRepository
                .findAllByCustomerIdOrderByCreatedAtDesc(customerId)
                .stream()
                .map(customerPackageMapper::toResponse)
                .toList();
    }

    @Transactional
    public CustomerPackageResponse changeStatus(
            UUID actorId,
            UUID customerPackageId,
            CustomerPackageStatus targetStatus,
            String reason
    ) {
        CustomerPackage customerPackage = customerPackageRepository
                .findById(customerPackageId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CUSTOMER_PACKAGE_NOT_FOUND
                ));
        accessControlService.requireAdminBranchAccess(
                actorId,
                customerPackage.getBranchId()
        );
        CustomerPackageStatus before = customerPackage.getStatus();
        Instant now = clock.instant();
        try {
            if (targetStatus == CustomerPackageStatus.PAUSED) {
                if (bookingRepository.existsByCustomerPackageIdAndStatusIn(
                        customerPackageId,
                        EnumSet.of(
                                BookingStatus.REGISTERED,
                                BookingStatus.ASSIGNED,
                                BookingStatus.CHECKED_IN
                        )
                )) {
                    throw new AppException(
                            ErrorCode.CUSTOMER_PACKAGE_HAS_ACTIVE_BOOKINGS
                    );
                }
                customerPackage.pause(now);
            } else if (targetStatus == CustomerPackageStatus.ACTIVE) {
                customerPackage.resume(now);
            } else {
                throw new AppException(
                        ErrorCode.CUSTOMER_PACKAGE_STATUS_CHANGE_NOT_ALLOWED
                );
            }
        } catch (IllegalStateException exception) {
            throw new AppException(
                    ErrorCode.CUSTOMER_PACKAGE_STATUS_CHANGE_NOT_ALLOWED
            );
        }
        CustomerPackageResponse response =
                customerPackageMapper.toResponse(customerPackage);
        auditLogService.append(new AuditEvent(
                actorId,
                customerPackage.getBranchId(),
                "CUSTOMER_PACKAGE_STATUS_CHANGED",
                "CustomerPackage",
                customerPackageId.toString(),
                objectMapper.createObjectNode().put("status", before.name()),
                objectMapper.createObjectNode().put("status", targetStatus.name()),
                reason.trim()
        ));
        customerRepository.findUserAccountIdByCustomerId(customerPackage.getCustomerId())
                .ifPresent(userAccountId -> notificationService.createIfAbsent(
                        userAccountId,
                        customerPackage.getBranchId(),
                        targetStatus == CustomerPackageStatus.ACTIVE
                                ? "PACKAGE_ACTIVATED"
                                : "PACKAGE_UPDATED",
                        targetStatus == CustomerPackageStatus.ACTIVE
                                ? "Gói tập đã được kích hoạt"
                                : "Gói tập đã được cập nhật",
                        targetStatus == CustomerPackageStatus.ACTIVE
                                ? "Gói tập của bạn đã được kích hoạt."
                                : "Trạng thái gói tập của bạn đã được cập nhật.",
                        "CUSTOMER_PACKAGE",
                        customerPackageId.toString()
                ));
        return response;
    }

    @Transactional
    public CustomerPackageResponse transfer(
            UUID actorId,
            UUID customerPackageId,
            TransferCustomerPackageRequest request
    ) {
        CustomerPackage customerPackage = customerPackageRepository
                .findByIdForUpdate(customerPackageId)
                .orElseThrow(() -> new AppException(
                        ErrorCode.CUSTOMER_PACKAGE_NOT_FOUND
                ));
        accessControlService.requireAdminBranchAccess(
                actorId,
                customerPackage.getBranchId()
        );
        if (bookingRepository.existsByCustomerPackageIdAndStatusIn(
                customerPackageId,
                EnumSet.of(
                        BookingStatus.REGISTERED,
                        BookingStatus.ASSIGNED,
                        BookingStatus.CHECKED_IN
                )
        )) {
            throw new AppException(ErrorCode.CUSTOMER_PACKAGE_HAS_ACTIVE_BOOKINGS);
        }
        Customer fromCustomer = customerRepository
                .findById(customerPackage.getCustomerId())
                .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
        Customer toCustomer = resolveTransferTarget(
                customerPackage.getBranchId(),
                request
        );
        if (fromCustomer.getId().equals(toCustomer.getId())) {
            throw new AppException(
                    ErrorCode.CUSTOMER_PACKAGE_TRANSFER_SELF_NOT_ALLOWED
            );
        }
        Instant now = clock.instant();
        CustomerPackage targetCurrentPackage = customerPackageRepository
                .findFirstByCustomerIdAndStatusInOrderByUpdatedAtDesc(
                        toCustomer.getId(),
                        CURRENT_STATUSES
                )
                .orElse(null);
        CustomerPackage responsePackage = customerPackage;
        try {
            if (targetCurrentPackage == null) {
                customerPackage.transferTo(toCustomer.getId(), now);
            } else {
                if (!targetCurrentPackage.getPlanCode().equals(customerPackage.getPlanCode())) {
                    throw new AppException(
                            ErrorCode.CUSTOMER_PACKAGE_TRANSFER_PLAN_MISMATCH
                    );
                }
                targetCurrentPackage.addTransferredSessions(
                        customerPackage.getRemainingSessions(),
                        now
                );
                customerPackage.markTransferredOut(now);
                responsePackage = targetCurrentPackage;
            }
        } catch (IllegalStateException exception) {
            throw new AppException(
                    ErrorCode.CUSTOMER_PACKAGE_TRANSFER_NOT_ALLOWED
            );
        }
        packageTransferRepository.save(new PackageTransfer(
                UUID.randomUUID(),
                customerPackage.getId(),
                fromCustomer.getId(),
                toCustomer.getId(),
                customerPackage.getBranchId(),
                request.feeVnd(),
                request.paymentMethod(),
                normalizeOptional(request.paymentReference()),
                request.note().trim(),
                actorId,
                now
        ));
        CustomerPackageResponse response =
                customerPackageMapper.toResponse(responsePackage);
        ObjectNode after = objectMapper.createObjectNode()
                .put("fromCustomerId", fromCustomer.getId().toString())
                .put("toCustomerId", toCustomer.getId().toString())
                .put("targetCustomerPackageId", responsePackage.getId().toString())
                .put("mergedIntoExistingPackage", targetCurrentPackage != null)
                .put("feeVnd", request.feeVnd())
                .put("paymentMethod", request.paymentMethod().name())
                .put("transferredSessions", customerPackage.getRemainingSessions());
        auditLogService.append(new AuditEvent(
                actorId,
                customerPackage.getBranchId(),
                "CUSTOMER_PACKAGE_TRANSFERRED",
                "CustomerPackage",
                customerPackageId.toString(),
                objectMapper.createObjectNode()
                        .put("customerId", fromCustomer.getId().toString()),
                after,
                request.note().trim()
        ));
        notifyPackageTransferred(fromCustomer, toCustomer, customerPackage);
        return response;
    }

    private void requireGoal(TrainingGoalRequest goal) {
        if (goal.targetWeightKg() == null
                && goal.targetBodyFatPercentage() == null
                && goal.targetWaistCm() == null
                && !StringUtils.hasText(goal.note())) {
            throw new AppException(ErrorCode.PACKAGE_GOAL_REQUIRED);
        }
    }

    private CustomerPackage.MeasurementValues measurementValues(
            InitialMeasurementRequest request
    ) {
        return new CustomerPackage.MeasurementValues(
                request.heightCm(),
                request.weightKg(),
                request.bodyFatPercentage(),
                request.muscleMassKg(),
                request.visceralFatLevel(),
                request.bustCm(),
                request.waistCm(),
                request.abdomenCm(),
                request.hipCm(),
                request.thighCm(),
                request.armCm()
        );
    }

    private CustomerPackage.GoalValues goalValues(TrainingGoalRequest request) {
        return new CustomerPackage.GoalValues(
                request.targetWeightKg(),
                request.targetBodyFatPercentage(),
                request.targetWaistCm(),
                normalizeOptional(request.note())
        );
    }

    private void appendAudits(
            UUID actorId,
            CustomerPackage customerPackage,
            CustomerPackageResponse response
    ) {
        ObjectNode packageState = objectMapper.createObjectNode()
                .put("customerId", customerPackage.getCustomerId().toString())
                .put("packagePlanId", customerPackage.getPackagePlanId().toString())
                .put("planCode", customerPackage.getPlanCode())
                .put("priceVnd", customerPackage.getPriceVnd())
                .put("totalSessions", customerPackage.getTotalSessions())
                .put("status", customerPackage.getStatus().name());
        auditLogService.append(new AuditEvent(
                actorId,
                customerPackage.getBranchId(),
                "CUSTOMER_PACKAGE_CREATED",
                "CustomerPackage",
                customerPackage.getId().toString(),
                null,
                packageState,
                null
        ));

        ObjectNode paymentState = objectMapper.createObjectNode()
                .put("customerPackageId", customerPackage.getId().toString())
                .put("amountVnd", response.payment().amountVnd())
                .put("paymentMethod", response.payment().paymentMethod().name())
                .put("status", response.payment().status().name());
        auditLogService.append(new AuditEvent(
                actorId,
                customerPackage.getBranchId(),
                "PAYMENT_RECORDED",
                "Payment",
                response.payment().id().toString(),
                null,
                paymentState,
                null
        ));
    }

    private void notifyPackagePurchased(
            Customer customer,
            CustomerPackage customerPackage,
            CustomerPackageResponse response
    ) {
        UUID userAccountId = customer.getUserAccount().getId();
        notificationService.createIfAbsent(
                userAccountId,
                customerPackage.getBranchId(),
                "PACKAGE_PURCHASED",
                "Mua gói thành công",
                "Bạn đã mua gói tập thành công.",
                "CUSTOMER_PACKAGE",
                customerPackage.getId().toString()
        );
        notificationService.createIfAbsent(
                userAccountId,
                customerPackage.getBranchId(),
                "PAYMENT_SUCCESS",
                "Thanh toán thành công",
                "Thanh toán thành công.",
                "PAYMENT",
                response.payment().id().toString()
        );
        notificationService.createIfAbsent(
                userAccountId,
                customerPackage.getBranchId(),
                "PACKAGE_ACTIVATED",
                "Gói tập đã được kích hoạt",
                "Gói tập của bạn đã được kích hoạt.",
                "CUSTOMER_PACKAGE",
                customerPackage.getId().toString()
        );
    }

    private Customer resolveTransferTarget(
            UUID branchId,
            TransferCustomerPackageRequest request
    ) {
        if (request.targetCustomerId() != null) {
            Customer customer = customerRepository.findByIdForUpdate(request.targetCustomerId())
                    .orElseThrow(() -> new AppException(ErrorCode.CUSTOMER_NOT_FOUND));
            if (!customer.getHomeBranchId().equals(branchId)
                    || customer.getStatus() != CustomerStatus.ACTIVE) {
                throw new AppException(ErrorCode.CUSTOMER_INACTIVE);
            }
            return customer;
        }
        if (!StringUtils.hasText(request.targetPhone())
                || !StringUtils.hasText(request.targetFullName())) {
            throw new AppException(ErrorCode.INVALID_REQUEST);
        }
        String normalizedPhone =
                PhoneNormalizer.normalizeVietnamesePhone(request.targetPhone());
        Customer existing = customerRepository.findByNormalizedPhone(normalizedPhone)
                .orElse(null);
        if (existing != null) {
            if (!existing.getHomeBranchId().equals(branchId)
                    || existing.getStatus() != CustomerStatus.ACTIVE) {
                throw new AppException(ErrorCode.CUSTOMER_INACTIVE);
            }
            return existing;
        }
        Role userRole = roleRepository.findByCode("USER")
                .orElseThrow(() -> new IllegalStateException("USER role is not configured"));
        UserAccount account = userAccountRepository.save(new UserAccount(
                UUID.randomUUID(),
                normalizedPhone,
                userRole
        ));
        Customer customer = new Customer(
                UUID.randomUUID(),
                account,
                branchId,
                request.targetFullName().trim(),
                null,
                null,
                null,
                null,
                "Tạo tự động khi nhận pass gói",
                clock.instant()
        );
        return customerRepository.save(customer);
    }

    private void notifyPackageTransferred(
            Customer fromCustomer,
            Customer toCustomer,
            CustomerPackage customerPackage
    ) {
        customerRepository.findUserAccountIdByCustomerId(fromCustomer.getId())
                .ifPresent(userAccountId -> notificationService.createIfAbsent(
                        userAccountId,
                        customerPackage.getBranchId(),
                        "PACKAGE_TRANSFERRED_OUT",
                        "Gói tập đã được pass",
                        "Gói tập của bạn đã được chuyển cho người nhận mới.",
                        "CUSTOMER_PACKAGE",
                        customerPackage.getId().toString()
                ));
        customerRepository.findUserAccountIdByCustomerId(toCustomer.getId())
                .ifPresent(userAccountId -> notificationService.createIfAbsent(
                        userAccountId,
                        customerPackage.getBranchId(),
                        "PACKAGE_TRANSFERRED_IN",
                        "Bạn đã nhận gói tập",
                        "Gói tập được pass đã được kích hoạt trên tài khoản của bạn.",
                        "CUSTOMER_PACKAGE",
                        customerPackage.getId().toString()
                ));
    }

    private String fingerprint(
            UUID customerId,
            CreateCustomerPackageRequest request
    ) {
        try {
            byte[] payload = objectMapper.writeValueAsString(
                    List.of(customerId, request)
            ).getBytes(StandardCharsets.UTF_8);
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(payload)
            );
        } catch (JsonProcessingException | NoSuchAlgorithmException exception) {
            throw new IllegalStateException("Cannot calculate request fingerprint", exception);
        }
    }

    private String normalizeOptional(String value) {
        return StringUtils.hasText(value) ? value.trim() : null;
    }
}
