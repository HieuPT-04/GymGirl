package com.gymgirl.backend.errorLog.controllers;

import com.gymgirl.backend.common.api.ApiResponse;
import com.gymgirl.backend.errorLog.dto.ErrorLogDetailResponse;
import com.gymgirl.backend.errorLog.dto.ErrorLogListResponse;
import com.gymgirl.backend.errorLog.entities.ErrorLog;
import com.gymgirl.backend.errorLog.services.ErrorLogService;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.web.PageableDefault;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/admin/error-logs")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
public class ErrorLogController {

    private final ErrorLogService errorLogService;

    @GetMapping
    public ApiResponse<Page<ErrorLogListResponse>> getAll(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String method,
            @PageableDefault(
                    size = 20,
                    sort = "createdAt",
                    direction = Sort.Direction.DESC
            ) Pageable pageable
    ) {
        Page<ErrorLogListResponse> response = errorLogService
                .findAll(search, status, method, pageable)
                .map(this::toListResponse);
        return ApiResponse.success(response);
    }

    @GetMapping("/{id}")
    public ApiResponse<ErrorLogDetailResponse> getById(@PathVariable UUID id) {
        return ApiResponse.success(toDetailResponse(errorLogService.findById(id)));
    }

    @DeleteMapping("/{id}")
    public ApiResponse<Void> delete(@PathVariable UUID id) {
        errorLogService.delete(id);
        return ApiResponse.success("Đã xóa nhật ký lỗi", null);
    }

    private ErrorLogListResponse toListResponse(ErrorLog log) {
        return new ErrorLogListResponse(
                log.getId(),
                log.getExceptionType(),
                log.getMessage(),
                log.getRequestMethod(),
                log.getRequestPath(),
                log.getStatusCode(),
                log.getRequestId(),
                log.getCreatedAt()
        );
    }

    private ErrorLogDetailResponse toDetailResponse(ErrorLog log) {
        return new ErrorLogDetailResponse(
                log.getId(),
                log.getExceptionType(),
                log.getMessage(),
                log.getStackTrace(),
                log.getRequestMethod(),
                log.getRequestPath(),
                log.getStatusCode(),
                log.getRequestId(),
                log.getCreatedAt()
        );
    }
}
