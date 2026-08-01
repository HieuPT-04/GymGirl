package com.gymgirl.backend.observability;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import java.util.Map;
import org.springframework.stereotype.Component;

@Component
public class SensitiveDataMasker {

    public static final String MASK = "[REDACTED]";

    public JsonNode mask(JsonNode source) {
        if (source == null) {
            return null;
        }

        JsonNode masked = source.deepCopy();
        maskRecursively(masked);
        return masked;
    }

    private void maskRecursively(JsonNode node) {
        if (node instanceof ObjectNode objectNode) {
            for (Map.Entry<String, JsonNode> field : objectNode.properties()) {
                if (isSensitive(field.getKey())) {
                    objectNode.put(field.getKey(), MASK);
                } else {
                    maskRecursively(field.getValue());
                }
            }
        } else if (node instanceof ArrayNode arrayNode) {
            arrayNode.forEach(this::maskRecursively);
        }
    }

    private boolean isSensitive(String fieldName) {
        String normalizedName = fieldName
                .replace("_", "")
                .replace("-", "")
                .toLowerCase();
        return normalizedName.contains("otp")
                || normalizedName.contains("token")
                || normalizedName.contains("phone")
                || normalizedName.contains("healthnote")
                || normalizedName.contains("medical")
                || normalizedName.contains("injury")
                || normalizedName.contains("paymentreference")
                || normalizedName.equals("authorization");
    }
}
