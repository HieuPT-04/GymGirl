import { describe, expect, it } from 'vitest';
import type { Booking } from '../types/admin';
import { bookingsForDate, scheduleWeekForDate, uniqueScheduleBookings } from './scheduleViews';

const booking = (id: string, date: string): Booking => ({
  id,
  customerId: `customer-${id}`,
  packageId: `package-${id}`,
  packageType: 'GROUP_1_5',
  date,
  startTime: '09:00',
  endTime: '10:00',
  status: 'REGISTERED',
});

const views = [
  {
    operationWeek: [{ date: '2026-07-27', short: 'T2', label: '27.07', name: 'Thứ Hai' }],
    bookings: [booking('booking-current', '2026-07-27')],
  },
  {
    operationWeek: [{ date: '2026-08-03', short: 'T2', label: '03.08', name: 'Thứ Hai' }],
    bookings: [
      booking('booking-next', '2026-08-03'),
      booking('booking-current', '2026-07-27'),
    ],
  },
];

describe('schedule week views', () => {
  it('finds the week that owns a business date', () => {
    expect(scheduleWeekForDate(views, '2026-08-03')).toBe(views[1]);
  });

  it('deduplicates the same booking returned by overlapping operation payloads', () => {
    expect(uniqueScheduleBookings(views).map((item) => item.id)).toEqual([
      'booking-current',
      'booking-next',
    ]);
  });

  it('returns only bookings for the requested day', () => {
    expect(bookingsForDate(views, '2026-07-27')).toHaveLength(1);
  });
});
