package com.gymgirl.backend.schedule.model;

public enum ScheduleWeekTab {
    CURRENT,
    NEXT;

    public static ScheduleWeekTab from(String value) {
        for (ScheduleWeekTab tab : values()) {
            if (tab.name().equalsIgnoreCase(value)) {
                return tab;
            }
        }
        throw new IllegalArgumentException("week must be current or next");
    }
}
