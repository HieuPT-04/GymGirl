package com.gymgirl.backend.membership;

import com.gymgirl.backend.membership.entity.PackageMeasurement;
import com.gymgirl.backend.membership.mapper.CustomerPackageMapper;
import java.math.BigDecimal;
import org.junit.jupiter.api.Test;
import org.mapstruct.factory.Mappers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class CustomerPackageMapperTest {

    private final CustomerPackageMapper mapper =
            Mappers.getMapper(CustomerPackageMapper.class);

    @Test
    void calculatesBmiFromHeightAndWeightWithoutPersistingIt() {
        PackageMeasurement measurement = mock(PackageMeasurement.class);
        when(measurement.getHeightCm()).thenReturn(new BigDecimal("160.00"));
        when(measurement.getWeightKg()).thenReturn(new BigDecimal("64.00"));

        assertThat(mapper.calculateBmi(measurement))
                .isEqualByComparingTo("25.00");
    }
}
