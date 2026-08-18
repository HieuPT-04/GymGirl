package com.gymgirl.backend.booking;

import com.gymgirl.backend.booking.service.BookingDemandCalculator;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.assertj.core.api.Assertions.assertThat;

class BookingDemandCalculatorTest {

    private final BookingDemandCalculator calculator = new BookingDemandCalculator();

    @ParameterizedTest
    @CsvSource({
            "0, 0",
            "1, 1",
            "2, 1",
            "5, 1",
            "6, 2",
            "8, 2",
            "10, 2"
    })
    void calculatesClassesForGroupCapacityFive(long bookings, int classes) {
        assertThat(calculator.classCount(bookings, 5)).isEqualTo(classes);
    }
}
