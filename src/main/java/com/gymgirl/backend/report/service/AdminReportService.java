package com.gymgirl.backend.report.service;

import com.gymgirl.backend.access.service.AccessControlService;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import com.gymgirl.backend.report.dto.response.AdminReportResponse;
import com.gymgirl.backend.report.dto.response.OperationMetrics;
import com.gymgirl.backend.report.dto.response.ReconciliationMetrics;
import com.gymgirl.backend.report.dto.response.ReportSourceRow;
import com.gymgirl.backend.report.model.ReportFilter;
import com.gymgirl.backend.report.model.ReportSource;
import com.gymgirl.backend.report.repository.ReportQueryRepository;
import com.gymgirl.backend.schedule.service.ScheduleWeekLifecycle;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

@Service
@RequiredArgsConstructor
public class AdminReportService {

    private final ReportQueryRepository reportQueryRepository;
    private final AccessControlService accessControlService;

    @Transactional(readOnly = true)
    public AdminReportResponse summary(
            UUID actorId,
            UUID branchId,
            LocalDate from,
            LocalDate to,
            UUID coachId,
            String planCode
    ) {
        ReportFilter filter = filter(
                actorId,
                branchId,
                from,
                to,
                coachId,
                planCode
        );
        var revenue = reportQueryRepository.revenue(filter);
        long[] operationCounts = reportQueryRepository.operations(filter);
        var operations = new OperationMetrics(
                operationCounts[0],
                operationCounts[1],
                operationCounts[2],
                operationCounts[3],
                operationCounts[4],
                operationCounts[5],
                operationCounts[6],
                operationCounts[7],
                percentage(operationCounts[3], operationCounts[2])
        );
        long packageRevenue = reportQueryRepository.packageRevenue(filter);
        long[] progress = reportQueryRepository.progressCounts(filter);
        return new AdminReportResponse(
                branchId,
                from,
                to,
                coachId,
                filter.planCode(),
                revenue,
                operations,
                reportQueryRepository.packages(filter),
                reportQueryRepository.customers(filter),
                reportQueryRepository.coachDailyLoad(filter),
                new ReconciliationMetrics(
                        revenue.totalRevenueVnd(),
                        packageRevenue,
                        revenue.totalRevenueVnd() == packageRevenue,
                        progress[0],
                        progress[1],
                        progress[0] == progress[1]
                )
        );
    }

    @Transactional(readOnly = true)
    public List<ReportSourceRow> drillDown(
            UUID actorId,
            UUID branchId,
            LocalDate from,
            LocalDate to,
            UUID coachId,
            String planCode,
            ReportSource source,
            int limit
    ) {
        return reportQueryRepository.sourceRows(
                filter(actorId, branchId, from, to, coachId, planCode),
                source,
                limit
        );
    }

    private ReportFilter filter(
            UUID actorId,
            UUID branchId,
            LocalDate from,
            LocalDate to,
            UUID coachId,
            String planCode
    ) {
        accessControlService.requireAdminBranchAccess(actorId, branchId);
        if (from.isAfter(to) || from.plusYears(1).isBefore(to)) {
            throw new AppException(
                    ErrorCode.INVALID_REQUEST,
                    "Khoảng báo cáo phải từ 1 ngày đến tối đa 1 năm"
            );
        }
        return new ReportFilter(
                branchId,
                from,
                to,
                from.atStartOfDay(ScheduleWeekLifecycle.BUSINESS_ZONE)
                        .toInstant(),
                to.plusDays(1)
                        .atStartOfDay(ScheduleWeekLifecycle.BUSINESS_ZONE)
                        .toInstant(),
                coachId,
                StringUtils.hasText(planCode) ? planCode.trim() : null
        );
    }

    private BigDecimal percentage(long numerator, long denominator) {
        if (denominator == 0) {
            return BigDecimal.ZERO.setScale(2);
        }
        return BigDecimal.valueOf(numerator)
                .multiply(BigDecimal.valueOf(100))
                .divide(
                        BigDecimal.valueOf(denominator),
                        2,
                        RoundingMode.HALF_UP
                );
    }
}
