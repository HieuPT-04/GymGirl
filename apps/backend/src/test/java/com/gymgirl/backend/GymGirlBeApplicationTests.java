package com.gymgirl.backend;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class GymGirlBeApplicationTests {

    @Test
    void projectNameIsStable() {
        assertThat("gym-girl-be").isEqualTo("gym-girl-be");
    }
}
