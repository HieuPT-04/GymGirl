package com.gymgirl.backend.membership.mapper;

import com.gymgirl.backend.common.mapper.CentralMapperConfig;
import com.gymgirl.backend.membership.dto.response.CustomerPackageResponse;
import com.gymgirl.backend.membership.dto.response.MeasurementResponse;
import com.gymgirl.backend.membership.dto.response.PaymentResponse;
import com.gymgirl.backend.membership.dto.response.TrainingGoalResponse;
import com.gymgirl.backend.membership.entity.CustomerPackage;
import com.gymgirl.backend.membership.entity.PackageMeasurement;
import com.gymgirl.backend.membership.entity.Payment;
import com.gymgirl.backend.membership.entity.TrainingGoal;
import java.math.BigDecimal;
import java.math.RoundingMode;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

@Mapper(config = CentralMapperConfig.class)
public interface CustomerPackageMapper {

    CustomerPackageResponse toResponse(CustomerPackage customerPackage);

    PaymentResponse toResponse(Payment payment);

    @Mapping(target = "bmi", expression = "java(calculateBmi(measurement))")
    MeasurementResponse toResponse(PackageMeasurement measurement);

    TrainingGoalResponse toResponse(TrainingGoal trainingGoal);

    default BigDecimal calculateBmi(PackageMeasurement measurement) {
        BigDecimal heightMeters = measurement.getHeightCm()
                .divide(BigDecimal.valueOf(100), 4, RoundingMode.HALF_UP);
        return measurement.getWeightKg()
                .divide(heightMeters.multiply(heightMeters), 2, RoundingMode.HALF_UP);
    }
}
