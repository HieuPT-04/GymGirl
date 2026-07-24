package com.gymgirl.backend.config.properties;

import jakarta.validation.Validation;
import jakarta.validation.Validator;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class ApplicationPropertiesValidationTest {

    private final Validator validator = Validation.buildDefaultValidatorFactory().getValidator();

    @Test
    void acceptsValidConfiguration() {
        assertThat(validator.validate(new JwtProperties(
                "women-gym-api",
                "development-only-secret-change-me-123456",
                20,
                14
        ))).isEmpty();
        assertThat(validator.validate(new OtpProperties(5, 60, 5, 5))).isEmpty();
        assertThat(validator.validate(new BookingProperties(60))).isEmpty();
        assertThat(validator.validate(
                new SchedulerProperties("Asia/Ho_Chi_Minh", 120)
        )).isEmpty();
        assertThat(validator.validate(
                new OutboxProperties(20, 5, 30, 300)
        )).isEmpty();
        assertThat(validator.validate(
                new CorsProperties(List.of("http://localhost:5173"))
        )).isEmpty();
    }

    @Test
    void rejectsUnsafeOrMissingConfiguration() {
        assertThat(validator.validate(new JwtProperties("", "short", 0, 0))).isNotEmpty();
        assertThat(validator.validate(new OtpProperties(0, 0, 0, 0))).isNotEmpty();
        assertThat(validator.validate(new BookingProperties(0))).isNotEmpty();
        assertThat(validator.validate(new SchedulerProperties("", 0))).isNotEmpty();
        assertThat(validator.validate(
                new OutboxProperties(0, 0, 0, 0)
        )).isNotEmpty();
        assertThat(validator.validate(new CorsProperties(List.of()))).isNotEmpty();
    }
}
