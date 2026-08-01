package com.gymgirl.backend.coach;

import com.gymgirl.backend.coach.entity.CoachChangeRequest;
import com.gymgirl.backend.coach.model.CoachChangeRequestStatus;
import com.gymgirl.backend.coach.model.CoachChangeRequestType;
import com.gymgirl.backend.coach.model.EmploymentType;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class CoachChangeRequestEntityTest {

    @Test
    void reviewsPendingRequestOnlyOnce() {
        Instant createdAt = Instant.parse("2026-07-26T08:00:00Z");
        UUID reviewerId = UUID.randomUUID();
        CoachChangeRequest request = new CoachChangeRequest(
                UUID.randomUUID(),
                UUID.randomUUID(),
                UUID.randomUUID(),
                CoachChangeRequestType.EMPLOYMENT_TYPE,
                EmploymentType.FULL_TIME,
                null,
                null,
                "Muốn chuyển loại hợp đồng",
                createdAt
        );

        request.review(
                CoachChangeRequestStatus.APPROVED,
                reviewerId,
                "Đã duyệt",
                createdAt.plusSeconds(60)
        );

        assertThat(request.getStatus())
                .isEqualTo(CoachChangeRequestStatus.APPROVED);
        assertThat(request.getReviewedBy()).isEqualTo(reviewerId);
        assertThatThrownBy(() -> request.review(
                CoachChangeRequestStatus.REJECTED,
                reviewerId,
                "Đổi quyết định",
                createdAt.plusSeconds(120)
        )).isInstanceOf(IllegalStateException.class);
    }
}
