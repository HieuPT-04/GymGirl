package com.gymgirl.backend.retention.service;

import com.gymgirl.backend.retention.dto.CustomerFollowUpRequest;
import com.gymgirl.backend.retention.dto.CustomerFollowUpResponse;
import com.gymgirl.backend.retention.dto.RetentionCaseResponse;
import com.gymgirl.backend.retention.dto.RetentionDashboardResponse;
import com.gymgirl.backend.retention.dto.RetentionKpiResponse;
import com.gymgirl.backend.retention.dto.RetentionRiskResponse;
import com.gymgirl.backend.retention.entity.CustomerFollowUp;
import com.gymgirl.backend.retention.entity.RetentionCase;
import com.gymgirl.backend.retention.entity.RetentionRisk;
import com.gymgirl.backend.retention.model.FollowUpResult;
import com.gymgirl.backend.retention.model.RetentionCaseStatus;
import com.gymgirl.backend.retention.model.RetentionRiskLevel;
import com.gymgirl.backend.retention.model.RetentionRiskType;
import com.gymgirl.backend.retention.repository.CustomerFollowUpRepository;
import com.gymgirl.backend.retention.repository.RetentionCaseRepository;
import com.gymgirl.backend.retention.repository.RetentionRiskRepository;
import jakarta.persistence.EntityManager;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class RetentionService {

    private static final int INACTIVE_DAYS = 14;
    private static final int LOW_SESSION_THRESHOLD = 2;
    private static final int CANCELLATION_THRESHOLD = 3;
    private static final int NO_SHOW_THRESHOLD = 2;

    private final EntityManager entityManager;
    private final RetentionCaseRepository retentionCaseRepository;
    private final RetentionRiskRepository retentionRiskRepository;
    private final CustomerFollowUpRepository followUpRepository;

    @Transactional
    public RetentionDashboardResponse dashboard(UUID branchId) {
        Instant now = Instant.now();
        List<CandidateRow> candidates = loadCandidates(branchId);
        List<RetentionCaseResponse> cases = candidates.stream()
                .map(candidate -> syncCase(candidate, now))
                .flatMap(Collection::stream)
                .sorted(Comparator.comparing(RetentionCaseResponse::riskScore).reversed())
                .toList();

        int eligible = Math.max(1, candidates.size());
        long renewed = candidates.stream()
                .filter(candidate -> "COMPLETED".equals(candidate.packageStatus()))
                .count();
        RetentionKpiResponse kpis = new RetentionKpiResponse(
                (int) Math.round((renewed * 100.0) / eligible),
                cases.size(),
                (int) cases.stream().filter(item -> item.risks().stream()
                        .anyMatch(risk -> risk.type() == RetentionRiskType.LOW_SESSION)).count(),
                (int) renewed,
                (int) retentionCaseRepository.countByStatus(RetentionCaseStatus.CHURNED)
        );
        return new RetentionDashboardResponse(kpis, cases);
    }

    @Transactional(readOnly = true)
    public RetentionCaseResponse detail(UUID id) {
        RetentionCase retentionCase = retentionCaseRepository.findById(id).orElseThrow();
        CandidateRow candidate = loadCandidate(retentionCase.getCustomerPackageId());
        List<RetentionRiskResponse> risks = retentionRiskRepository.findAllByRetentionCaseIdIn(List.of(id))
                .stream()
                .map(this::toRiskResponse)
                .toList();
        List<CustomerFollowUpResponse> followUps = followUpRepository
                .findAllByRetentionCaseIdOrderByCreatedAtDesc(id)
                .stream()
                .map(this::toFollowUpResponse)
                .toList();
        return toCaseResponse(retentionCase, candidate, risks, followUps);
    }

    @Transactional
    public CustomerFollowUpResponse createFollowUp(
            UUID retentionCaseId,
            UUID staffId,
            CustomerFollowUpRequest request
    ) {
        RetentionCase retentionCase = retentionCaseRepository.findById(retentionCaseId).orElseThrow();
        Instant now = Instant.now();
        CustomerFollowUp followUp = followUpRepository.save(new CustomerFollowUp(
                UUID.randomUUID(),
                retentionCaseId,
                retentionCase.getCustomerId(),
                staffId,
                request.type(),
                request.result(),
                request.note(),
                request.nextFollowUpAt(),
                now
        ));
        retentionCase.markInProgress(staffId, now);
        if (request.result() == FollowUpResult.RENEWED) {
            retentionCase.markRenewed(now);
        }
        retentionCaseRepository.save(retentionCase);
        return toFollowUpResponse(followUp);
    }

    private List<RetentionCaseResponse> syncCase(CandidateRow candidate, Instant now) {
        List<RiskSignal> signals = detectSignals(candidate, now);
        if (signals.isEmpty()) {
            return List.of();
        }

        int score = Math.min(100, signals.stream().mapToInt(RiskSignal::score).sum());
        RetentionRiskLevel level = level(score);
        RetentionRiskType primary = signals.stream()
                .max(Comparator.comparingInt(RiskSignal::score))
                .map(RiskSignal::type)
                .orElse(null);
        RetentionCase retentionCase = retentionCaseRepository
                .findByCustomerIdAndCustomerPackageIdAndStatusIn(
                        candidate.customerId(),
                        candidate.packageId(),
                        List.of(RetentionCaseStatus.OPEN, RetentionCaseStatus.IN_PROGRESS)
                )
                .orElseGet(() -> new RetentionCase(
                        UUID.randomUUID(),
                        candidate.customerId(),
                        candidate.packageId(),
                        score,
                        level,
                        primary,
                        now
                ));

        retentionCase.updateRisk(score, level, primary, now);
        RetentionCase savedCase = retentionCaseRepository.save(retentionCase);
        retentionRiskRepository.deleteAllByRetentionCaseId(savedCase.getId());
        retentionRiskRepository.flush();
        List<RetentionRisk> risks = signals.stream()
                .map(signal -> new RetentionRisk(
                        UUID.randomUUID(),
                        savedCase.getId(),
                        signal.type(),
                        signal.score(),
                        signal.label(),
                        now
                ))
                .toList();
        retentionRiskRepository.saveAll(risks);
        List<RetentionRiskResponse> riskResponses = risks.stream().map(this::toRiskResponse).toList();
        List<CustomerFollowUpResponse> followUps = followUpRepository
                .findAllByRetentionCaseIdOrderByCreatedAtDesc(savedCase.getId())
                .stream()
                .map(this::toFollowUpResponse)
                .toList();
        return List.of(toCaseResponse(savedCase, candidate, riskResponses, followUps));
    }

    private List<RiskSignal> detectSignals(CandidateRow candidate, Instant now) {
        List<RiskSignal> signals = new ArrayList<>();
        if (candidate.completedSessions() == 0) {
            long daysSinceActivation = ChronoUnit.DAYS.between(candidate.activatedAt(), now);
            if (daysSinceActivation >= INACTIVE_DAYS) {
                signals.add(new RiskSignal(
                        RetentionRiskType.INACTIVE,
                        20,
                        "Chưa tập buổi đầu sau " + daysSinceActivation + " ngày"
                ));
            }
        } else if (candidate.lastCheckInAt() != null &&
                candidate.lastCheckInAt().isBefore(now.minus(INACTIVE_DAYS, ChronoUnit.DAYS))) {
            long days = ChronoUnit.DAYS.between(candidate.lastCheckInAt(), now);
            signals.add(new RiskSignal(RetentionRiskType.INACTIVE, 25, days + " ngày chưa tập"));
        }
        if (candidate.remainingSessions() <= LOW_SESSION_THRESHOLD) {
            signals.add(new RiskSignal(RetentionRiskType.LOW_SESSION, 20, "Còn " + candidate.remainingSessions() + " buổi PT"));
        }
        if (candidate.cancelledBookingsLast30Days() >= CANCELLATION_THRESHOLD) {
            signals.add(new RiskSignal(RetentionRiskType.FREQUENT_CANCELLATION, 10, "Hủy lịch nhiều lần"));
        }
        if (candidate.noShowBookingsLast30Days() >= NO_SHOW_THRESHOLD) {
            signals.add(new RiskSignal(RetentionRiskType.NO_SHOW, 10, "Không đến lịch đã xếp"));
        }
        if ("COMPLETED".equals(candidate.packageStatus()) || "AWAITING_ASSESSMENT".equals(candidate.packageStatus())) {
            signals.add(new RiskSignal(RetentionRiskType.EXPIRED_NOT_RENEWED, 25, "Gói đã hết buổi, chưa thấy gói mới"));
        }
        return signals;
    }

    private RetentionRiskLevel level(int score) {
        if (score >= 80) return RetentionRiskLevel.CRITICAL;
        if (score >= 60) return RetentionRiskLevel.HIGH;
        if (score >= 30) return RetentionRiskLevel.MEDIUM;
        return RetentionRiskLevel.LOW;
    }

    @SuppressWarnings("unchecked")
    private List<CandidateRow> loadCandidates(UUID branchId) {
        return ((List<Object[]>) entityManager.createNativeQuery("""
                SELECT
                    cp.id,
                    c.id,
                    c.full_name,
                    ua.normalized_phone,
                    cp.plan_name,
                    cp.status,
                    cp.total_sessions,
                    cp.completed_sessions,
                    cp.activated_at,
                    MAX(CASE WHEN b.status IN ('CHECKED_IN', 'COMPLETED') THEN b.starts_at END) AS last_check_in_at,
                    COUNT(CASE WHEN b.status IN ('CHECKED_IN', 'COMPLETED') AND b.starts_at >= NOW() - INTERVAL '30 days' THEN 1 END) AS check_ins_30,
                    COUNT(CASE WHEN b.status = 'CANCELLED' AND b.starts_at >= NOW() - INTERVAL '30 days' THEN 1 END) AS cancelled_30,
                    COUNT(CASE WHEN b.status = 'NO_SHOW' AND b.starts_at >= NOW() - INTERVAL '30 days' THEN 1 END) AS no_show_30,
                    latest_coach.id AS coach_id,
                    latest_coach.full_name AS coach_name
                FROM customer_packages cp
                JOIN customers c ON c.id = cp.customer_id
                JOIN user_accounts ua ON ua.id = c.user_account_id
                LEFT JOIN bookings b ON b.customer_package_id = cp.id
                LEFT JOIN LATERAL (
                    SELECT coach.id, coach.full_name
                    FROM bookings lb
                    JOIN class_sessions cs ON cs.id = lb.class_session_id
                    JOIN coaches coach ON coach.id = cs.coach_id
                    WHERE lb.customer_package_id = cp.id
                    ORDER BY lb.starts_at DESC
                    LIMIT 1
                ) latest_coach ON TRUE
                WHERE cp.branch_id = :branchId
                  AND cp.status IN ('ACTIVE', 'PAUSED', 'AWAITING_ASSESSMENT', 'COMPLETED')
                GROUP BY cp.id, c.id, c.full_name, ua.normalized_phone, cp.plan_name, cp.status,
                    cp.total_sessions, cp.completed_sessions, cp.activated_at, latest_coach.id, latest_coach.full_name
                ORDER BY cp.updated_at DESC
                """)
                .setParameter("branchId", branchId)
                .getResultList()).stream().map(this::toCandidate).toList();
    }

    private CandidateRow loadCandidate(UUID customerPackageId) {
        Object[] row = (Object[]) entityManager.createNativeQuery("""
                SELECT
                    cp.id,
                    c.id,
                    c.full_name,
                    ua.normalized_phone,
                    cp.plan_name,
                    cp.status,
                    cp.total_sessions,
                    cp.completed_sessions,
                    cp.activated_at,
                    MAX(CASE WHEN b.status IN ('CHECKED_IN', 'COMPLETED') THEN b.starts_at END) AS last_check_in_at,
                    COUNT(CASE WHEN b.status IN ('CHECKED_IN', 'COMPLETED') AND b.starts_at >= NOW() - INTERVAL '30 days' THEN 1 END) AS check_ins_30,
                    COUNT(CASE WHEN b.status = 'CANCELLED' AND b.starts_at >= NOW() - INTERVAL '30 days' THEN 1 END) AS cancelled_30,
                    COUNT(CASE WHEN b.status = 'NO_SHOW' AND b.starts_at >= NOW() - INTERVAL '30 days' THEN 1 END) AS no_show_30,
                    latest_coach.id AS coach_id,
                    latest_coach.full_name AS coach_name
                FROM customer_packages cp
                JOIN customers c ON c.id = cp.customer_id
                JOIN user_accounts ua ON ua.id = c.user_account_id
                LEFT JOIN bookings b ON b.customer_package_id = cp.id
                LEFT JOIN LATERAL (
                    SELECT coach.id, coach.full_name
                    FROM bookings lb
                    JOIN class_sessions cs ON cs.id = lb.class_session_id
                    JOIN coaches coach ON coach.id = cs.coach_id
                    WHERE lb.customer_package_id = cp.id
                    ORDER BY lb.starts_at DESC
                    LIMIT 1
                ) latest_coach ON TRUE
                WHERE cp.id = :customerPackageId
                GROUP BY cp.id, c.id, c.full_name, ua.normalized_phone, cp.plan_name, cp.status,
                    cp.total_sessions, cp.completed_sessions, cp.activated_at, latest_coach.id, latest_coach.full_name
                """)
                .setParameter("customerPackageId", customerPackageId)
                .getSingleResult();
        return toCandidate(row);
    }

    private CandidateRow toCandidate(Object[] row) {
        int totalSessions = intValue(row[6]);
        int completedSessions = intValue(row[7]);
        return new CandidateRow(
                (UUID) row[0],
                (UUID) row[1],
                (String) row[2],
                (String) row[3],
                (String) row[4],
                (String) row[5],
                totalSessions,
                completedSessions,
                Math.max(0, totalSessions - completedSessions),
                instant(row[8]),
                instant(row[9]),
                intValue(row[10]),
                intValue(row[11]),
                intValue(row[12]),
                (UUID) row[13],
                (String) row[14]
        );
    }

    private RetentionCaseResponse toCaseResponse(
            RetentionCase retentionCase,
            CandidateRow candidate,
            List<RetentionRiskResponse> risks,
            List<CustomerFollowUpResponse> followUps
    ) {
        String followUpStatus = followUps.isEmpty()
                ? "Chưa liên hệ"
                : followUpLabel(followUps.get(0).result());
        return new RetentionCaseResponse(
                retentionCase.getId(),
                candidate.customerId(),
                "KH-" + candidate.customerId().toString().substring(0, 8).toUpperCase(),
                candidate.customerName(),
                candidate.phone(),
                candidate.packageId(),
                candidate.packageName(),
                candidate.packageStatus(),
                candidate.totalSessions(),
                candidate.completedSessions(),
                candidate.remainingSessions(),
                candidate.checkInsLast30Days(),
                candidate.cancelledBookingsLast30Days(),
                candidate.noShowBookingsLast30Days(),
                candidate.lastCheckInAt(),
                null,
                candidate.coachId(),
                candidate.coachName(),
                retentionCase.getRiskScore(),
                retentionCase.getRiskLevel(),
                retentionCase.getStatus(),
                retentionCase.getPrimaryRiskReason(),
                followUpStatus,
                retentionCase.getOpenedAt(),
                retentionCase.getUpdatedAt(),
                risks,
                followUps
        );
    }

    private RetentionRiskResponse toRiskResponse(RetentionRisk risk) {
        return new RetentionRiskResponse(
                risk.getId(),
                risk.getType(),
                risk.getScore(),
                risk.getMetadata(),
                risk.getDetectedAt(),
                risk.getMetadata()
        );
    }

    private CustomerFollowUpResponse toFollowUpResponse(CustomerFollowUp followUp) {
        return new CustomerFollowUpResponse(
                followUp.getId(),
                followUp.getRetentionCaseId(),
                followUp.getCustomerId(),
                followUp.getStaffId(),
                "Admin",
                followUp.getType(),
                followUp.getResult(),
                followUp.getNote(),
                followUp.getNextFollowUpAt(),
                followUp.getCreatedAt()
        );
    }

    private String followUpLabel(FollowUpResult result) {
        return switch (result) {
            case CONTACTED -> "Đã liên hệ";
            case CALL_BACK -> "Hẹn gọi lại";
            case INTERESTED -> "Đang cân nhắc";
            case RENEWED -> "Đồng ý gia hạn";
            case NOT_INTERESTED -> "Không gia hạn";
            case NO_RESPONSE -> "Chưa phản hồi";
        };
    }

    private Instant instant(Object value) {
        if (value == null) return null;
        if (value instanceof Instant instant) return instant;
        if (value instanceof Timestamp timestamp) return timestamp.toInstant();
        return Instant.parse(value.toString());
    }

    private int intValue(Object value) {
        if (value == null) return 0;
        if (value instanceof Number number) return number.intValue();
        return Integer.parseInt(Objects.toString(value));
    }

    private record CandidateRow(
            UUID packageId,
            UUID customerId,
            String customerName,
            String phone,
            String packageName,
            String packageStatus,
            int totalSessions,
            int completedSessions,
            int remainingSessions,
            Instant activatedAt,
            Instant lastCheckInAt,
            int checkInsLast30Days,
            int cancelledBookingsLast30Days,
            int noShowBookingsLast30Days,
            UUID coachId,
            String coachName
    ) {
    }

    private record RiskSignal(RetentionRiskType type, int score, String label) {
    }
}
