package com.gymgirl.backend.notification;

import com.fasterxml.jackson.databind.JsonNode;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.AndroidConfig;
import com.google.firebase.messaging.AndroidNotification;
import com.google.firebase.messaging.FirebaseMessaging;
import com.google.firebase.messaging.FirebaseMessagingException;
import com.google.firebase.messaging.MessagingErrorCode;
import com.google.firebase.messaging.Message;
import com.gymgirl.backend.notification.service.UserNotificationService;
import com.gymgirl.backend.userDevice.entity.UserDevice;
import com.gymgirl.backend.userDevice.service.UserDeviceService;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
@ConditionalOnBean(FirebaseApp.class)
public class FcmNotificationAdapter implements NotificationAdapter {

    private static final String WORKOUT_REMINDERS_CHANNEL = "workout-reminders";

    private final UserDeviceService userDeviceService;
    private final UserNotificationService userNotificationService;

    @Override
    public void send(NotificationDelivery delivery) {
        JsonNode payload = delivery.payload();
        UUID recipientUserId = requiredUuid(payload, "recipientUserId");
        String title = text(payload, "title", "Thông báo Women Gym");
        String body = text(payload, "body", "Bạn có thông báo mới.");
        String targetType = textOrNull(payload, "targetType");
        String targetId = textOrNull(payload, "targetId");
        UUID branchId = optionalUuid(payload, "branchId");

        userNotificationService.createIfAbsent(
                recipientUserId,
                branchId,
                delivery.eventType(),
                title,
                body,
                targetType,
                targetId
        );

        var devices = userDeviceService.findActiveDevices(recipientUserId);
        log.info(
                "[WorkoutReminder] Sending notification eventId={} type={} user={} devices={}",
                delivery.eventId(),
                delivery.eventType(),
                recipientUserId,
                devices.size()
        );

        RuntimeException firstRetryableFailure = null;
        int successfulSends = 0;
        for (UserDevice device : devices) {
            try {
                String response = FirebaseMessaging.getInstance().send(
                        messageFor(device.getFcmToken(), title, body, payload)
                );
                successfulSends++;
                log.info(
                        "[WorkoutReminder] FCM response eventId={} tokenPreview={} response={}",
                        delivery.eventId(),
                        tokenPreview(device.getFcmToken()),
                        response
                );
            } catch (FirebaseMessagingException exception) {
                if (isInvalidToken(exception)) {
                    userDeviceService.deactivateToken(device.getFcmToken());
                    log.warn(
                            "[WorkoutReminder] Disabled invalid FCM token eventId={} tokenPreview={} code={}",
                            delivery.eventId(),
                            tokenPreview(device.getFcmToken()),
                            exception.getMessagingErrorCode()
                    );
                    continue;
                }
                log.warn(
                        "[WorkoutReminder] FCM send failed eventId={} tokenPreview={} code={}",
                        delivery.eventId(),
                        tokenPreview(device.getFcmToken()),
                        exception.getMessagingErrorCode()
                );
                if (firstRetryableFailure == null) {
                    firstRetryableFailure = new IllegalStateException(
                            "FCM delivery failed",
                            exception
                    );
                }
            }
        }
        if (firstRetryableFailure != null && successfulSends == 0) {
            throw firstRetryableFailure;
        }
    }

    private Message messageFor(
            String token,
            String title,
            String body,
            JsonNode payload
    ) {
        return Message.builder()
                .setToken(token)
                .setNotification(
                        com.google.firebase.messaging.Notification.builder()
                                .setTitle(title)
                                .setBody(body)
                                .build()
                )
                .setAndroidConfig(AndroidConfig.builder()
                        .setNotification(AndroidNotification.builder()
                                .setChannelId(WORKOUT_REMINDERS_CHANNEL)
                                .build())
                        .build())
                .putAllData(dataPayload(payload))
                .build();
    }

    private Map<String, String> dataPayload(JsonNode payload) {
        Map<String, String> data = new LinkedHashMap<>();
        payload.fields().forEachRemaining(entry -> {
            JsonNode value = entry.getValue();
            if (value.isTextual() || value.isNumber() || value.isBoolean()) {
                data.put(entry.getKey(), value.asText());
            }
        });
        return data;
    }

    private boolean isInvalidToken(FirebaseMessagingException exception) {
        MessagingErrorCode code = exception.getMessagingErrorCode();
        return code == MessagingErrorCode.UNREGISTERED
                || code == MessagingErrorCode.INVALID_ARGUMENT;
    }

    private UUID requiredUuid(JsonNode payload, String field) {
        String value = textOrNull(payload, field);
        if (value == null) {
            throw new IllegalArgumentException("Missing payload field: " + field);
        }
        return UUID.fromString(value);
    }

    private UUID optionalUuid(JsonNode payload, String field) {
        String value = textOrNull(payload, field);
        return value == null ? null : UUID.fromString(value);
    }

    private String text(JsonNode payload, String field, String fallback) {
        String value = textOrNull(payload, field);
        return value == null ? fallback : value;
    }

    private String textOrNull(JsonNode payload, String field) {
        JsonNode value = payload.get(field);
        if (value == null || value.isNull() || value.asText().isBlank()) {
            return null;
        }
        return value.asText();
    }

    private String tokenPreview(String token) {
        return token.length() <= 15 ? token : token.substring(0, 15) + "...";
    }
}
