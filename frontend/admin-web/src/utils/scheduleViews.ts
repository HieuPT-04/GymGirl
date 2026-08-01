import type { Booking } from '../types/admin';
import type { ScheduleWeekView } from '../store/AdminStore';

export const uniqueScheduleBookings = (views: Pick<ScheduleWeekView, 'bookings'>[]) =>
  [...new Map(
    views.flatMap((view) => view.bookings).map((booking) => [booking.id, booking]),
  ).values()];

export const scheduleWeekForDate = (
  views: Pick<ScheduleWeekView, 'operationWeek'>[],
  date: string,
) => views.find((view) => view.operationWeek.some((day) => day.date === date));

export const bookingsForDate = (
  views: Pick<ScheduleWeekView, 'bookings'>[],
  date: string,
): Booking[] => uniqueScheduleBookings(views).filter((booking) => booking.date === date);
