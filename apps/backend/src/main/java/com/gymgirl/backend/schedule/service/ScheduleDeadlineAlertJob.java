package com.gymgirl.backend.schedule.service;

import com.gymgirl.backend.observability.SchedulerMonitor;
import java.time.Clock;
import lombok.RequiredArgsConstructor;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class ScheduleDeadlineAlertJob {

    private final ScheduleDeadlineAlertService alertService;
    private final SchedulerMonitor schedulerMonitor;
    private final Clock clock;

    @Scheduled(
            cron = "${app.scheduler.publish-alert-first-cron:0 0 20 * * SUN}",
            zone = "${app.scheduler.timezone:Asia/Ho_Chi_Minh}"
    )
    @SchedulerLock(
            name = "schedulePublishAlertAt20",
            lockAtMostFor = "PT5M"
    )
    public void alertAt20() {
        schedulerMonitor.run(
                "schedule_publish_alert_20",
                () -> alertService.createUnpublishedAlerts(
                        clock.instant(),
                        "20:00"
                )
        );
    }

    @Scheduled(
            cron = "${app.scheduler.publish-alert-final-cron:0 30 21 * * SUN}",
            zone = "${app.scheduler.timezone:Asia/Ho_Chi_Minh}"
    )
    @SchedulerLock(
            name = "schedulePublishAlertAt2130",
            lockAtMostFor = "PT5M"
    )
    public void alertAt2130() {
        schedulerMonitor.run(
                "schedule_publish_alert_2130",
                () -> alertService.createUnpublishedAlerts(
                        clock.instant(),
                        "21:30"
                )
        );
    }
}
