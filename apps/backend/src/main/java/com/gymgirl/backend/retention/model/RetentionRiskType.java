package com.gymgirl.backend.retention.model;

public enum RetentionRiskType {
    INACTIVE,
    LOW_SESSION,
    EXPIRING_SOON,
    LOW_RATING,
    FREQUENT_CANCELLATION,
    NO_SHOW,
    EXPIRED_NOT_RENEWED
}
