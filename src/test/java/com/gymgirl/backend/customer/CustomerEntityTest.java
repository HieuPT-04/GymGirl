package com.gymgirl.backend.customer;

import com.gymgirl.backend.auth.entity.UserAccount;
import com.gymgirl.backend.customer.entity.Customer;
import com.gymgirl.backend.customer.model.CustomerStatus;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class CustomerEntityTest {

    @Test
    void changingCustomerStatusAlsoChangesLoginAccountStatus() {
        UserAccount account = mock(UserAccount.class);
        Instant createdAt = Instant.parse("2026-07-23T10:00:00Z");
        Customer customer = new Customer(
                UUID.randomUUID(),
                account,
                UUID.randomUUID(),
                "Ngọc Anh",
                LocalDate.of(1998, 5, 20),
                null,
                null,
                null,
                null,
                createdAt
        );
        Instant updatedAt = createdAt.plusSeconds(60);

        customer.changeStatus(CustomerStatus.INACTIVE, updatedAt);

        assertThat(customer.getStatus()).isEqualTo(CustomerStatus.INACTIVE);
        assertThat(customer.getUpdatedAt()).isEqualTo(updatedAt);
        verify(account).changeActiveStatus(false);
    }
}
