package com.gymgirl.backend.reminder.service;

import com.gymgirl.backend.observability.SchedulerMonitor;
import java.time.Clock;
import lombok.RequiredArgsConstructor;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ClassReminderScheduledJob {

    private final ClassReminderService classReminderService;
    private final SchedulerMonitor schedulerMonitor;
    private final Clock clock;

    @Scheduled(
            cron = "${app.scheduler.reminder-cron:0 * * * * *}",
            zone = "${app.scheduler.timezone:Asia/Ho_Chi_Minh}"
    )
    @SchedulerLock(
            name = "classReminderGeneration",
            lockAtMostFor = "PT50S"
    )
    public void createReminders() {
        schedulerMonitor.run(
                "class_reminder_generation",
                () -> classReminderService.createDueReminders(clock.instant())
        );
    }
}
