package com.gymgirl.backend.observability;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SensitiveDataMaskerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final SensitiveDataMasker masker = new SensitiveDataMasker();

    @Test
    void masksSensitiveFieldsAtEveryDepth() throws Exception {
        JsonNode source = objectMapper.readTree("""
                {
                  "phone": "0901234567",
                  "otpCode": "123456",
                  "profile": {
                    "health_note": "Đau lưng",
                    "name": "Ngọc Anh"
                  },
                  "payments": [
                    {
                      "paymentReference": "PAY-001",
                      "amount": 2600000
                    }
                  ],
                  "refresh-token": "secret"
                }
                """);

        JsonNode masked = masker.mask(source);

        assertThat(masked.path("phone").asText()).isEqualTo(SensitiveDataMasker.MASK);
        assertThat(masked.path("otpCode").asText()).isEqualTo(SensitiveDataMasker.MASK);
        assertThat(masked.path("profile").path("health_note").asText())
                .isEqualTo(SensitiveDataMasker.MASK);
        assertThat(masked.path("payments").get(0).path("paymentReference").asText())
                .isEqualTo(SensitiveDataMasker.MASK);
        assertThat(masked.path("refresh-token").asText())
                .isEqualTo(SensitiveDataMasker.MASK);
        assertThat(masked.path("profile").path("name").asText()).isEqualTo("Ngọc Anh");
        assertThat(masked.path("payments").get(0).path("amount").asLong())
                .isEqualTo(2_600_000L);
        assertThat(source.path("phone").asText()).isEqualTo("0901234567");
    }
}
