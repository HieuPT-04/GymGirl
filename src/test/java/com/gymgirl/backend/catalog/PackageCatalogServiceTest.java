package com.gymgirl.backend.catalog;

import com.gymgirl.backend.catalog.dto.response.PackagePlanResponse;
import com.gymgirl.backend.catalog.entity.PackagePlan;
import com.gymgirl.backend.catalog.mapper.PackagePlanMapper;
import com.gymgirl.backend.catalog.model.PackagePlanStatus;
import com.gymgirl.backend.catalog.repository.PackagePlanRepository;
import com.gymgirl.backend.catalog.service.PackageCatalogService;
import com.gymgirl.backend.exception.AppException;
import com.gymgirl.backend.exception.ErrorCode;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PackageCatalogServiceTest {

    private static final UUID PLAN_ID =
            UUID.fromString("00000000-0000-0000-0000-000000001501");

    @Mock
    PackagePlanRepository packagePlanRepository;

    @Mock
    PackagePlanMapper packagePlanMapper;

    @InjectMocks
    PackageCatalogService packageCatalogService;

    @Test
    void listsOnlyActivePlansUsingConfiguredDisplayOrder() {
        PackagePlan plan = mock(PackagePlan.class);
        PackagePlanResponse response = new PackagePlanResponse(
                PLAN_ID,
                "GROUP_1_TO_5",
                "Gói nhóm 1 PT / tối đa 5 khách",
                2_600_000,
                5,
                12
        );
        when(packagePlanRepository.findAllByStatusOrderByDisplayOrderAsc(
                PackagePlanStatus.ACTIVE
        )).thenReturn(List.of(plan));
        when(packagePlanMapper.toResponse(plan)).thenReturn(response);

        assertThat(packageCatalogService.listActive()).containsExactly(response);
        verify(packagePlanRepository).findAllByStatusOrderByDisplayOrderAsc(
                PackagePlanStatus.ACTIVE
        );
    }

    @Test
    void rejectsUnknownOrInactivePlan() {
        when(packagePlanRepository.findByIdAndStatus(
                PLAN_ID,
                PackagePlanStatus.ACTIVE
        )).thenReturn(Optional.empty());

        assertThatThrownBy(() -> packageCatalogService.getActive(PLAN_ID))
                .isInstanceOf(AppException.class)
                .extracting("errorCode")
                .isEqualTo(ErrorCode.PACKAGE_PLAN_NOT_FOUND);
    }
}
