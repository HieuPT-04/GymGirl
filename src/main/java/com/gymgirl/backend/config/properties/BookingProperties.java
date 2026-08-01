package com.gymgirl.backend.config.properties;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import java.time.LocalTime;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

@Validated
@ConfigurationProperties(prefix = "app.booking")
public record BookingProperties(
        @Min(1) @Max(1440) int lockMinutes,
        @NotNull LocalTime openingStart,
        @NotNull LocalTime openingEnd
) {

    @AssertTrue(message = "Giờ hoạt động phải là mốc đầu giờ hợp lệ")
    public boolean isOpeningWindowValid() {
        return openingStart != null
                && openingEnd != null
                && openingStart.isBefore(openingEnd)
                && openingStart.getMinute() == 0
                && openingStart.getSecond() == 0
                && openingStart.getNano() == 0
                && openingEnd.getMinute() == 0
                && openingEnd.getSecond() == 0
                && openingEnd.getNano() == 0;
    }
}
