import { describe, expect, it } from 'vitest';
import { timeSlots, type Booking, type Coach, type CoachScheduleRequest, type SlotAssignment } from '../types/admin';
import { getRequiredCoachCount, getScheduleIssues, isCoachAvailable } from './scheduling';

describe('quy tắc xếp lịch Women Gym', () => {
  it('tính đúng số PT cần cho cả ba loại gói', () => {
    expect(getRequiredCoachCount(8, 'GROUP_1_5')).toBe(2);
    expect(getRequiredCoachCount(3, 'SEMI_PRIVATE_1_2')).toBe(2);
    expect(getRequiredCoachCount(2, 'PRIVATE_1_1')).toBe(2);
  });

  it('Full-time khả dụng mọi khung giờ, Part-time chỉ khả dụng khi ca đã duyệt', () => {
    const fullTime: Coach = { id: 'pt-full', code: 'PT001', name: 'Full', phone: '090', employment: 'FULL_TIME', status: 'ACTIVE', maxSlotsPerDay: 8 };
    const partTime: Coach = { ...fullTime, id: 'pt-part', employment: 'PART_TIME' };
    const request: CoachScheduleRequest = { id: 'req-1', coachId: 'pt-part', date: '2026-07-29', startTime: '18:00', submittedAt: '20.07', status: 'APPROVED' };
    expect(isCoachAvailable(fullTime, [], '2026-07-29', '05:00')).toBe(true);
    expect(isCoachAvailable(fullTime, [], '2026-07-29', '21:00')).toBe(true);
    expect(isCoachAvailable(partTime, [request], '2026-07-29', '18:00')).toBe(true);
    expect(isCoachAvailable(partTime, [request], '2026-07-29', '19:00')).toBe(false);
    expect(isCoachAvailable({ ...fullTime, status: 'LOCKED' }, [], '2026-07-29', '18:00')).toBe(false);
  });

  it('phòng gym có đủ 17 ca từ 05:00 đến ca cuối 21:00', () => {
    expect(timeSlots).toHaveLength(17);
    expect(timeSlots[0]).toBe('05:00');
    expect(timeSlots.at(-1)).toBe('21:00');
  });

  it('không cho công bố khi còn booking chờ phân', () => {
    const bookings: Booking[] = [{ id: 'bk-1', customerId: 'cus-1', packageId: 'pkg-1', packageType: 'GROUP_1_5', date: '2026-07-29', startTime: '18:00', endTime: '19:00', status: 'REGISTERED' }];
    expect(getScheduleIssues(bookings, [])).toContain('1 booking chưa được phân PT');
  });

  it('phát hiện PT bị phân trùng giờ', () => {
    const assignments: SlotAssignment[] = [
      { id: 'as-1', date: '2026-07-29', startTime: '18:00', endTime: '19:00', coachId: 'pt-1', packageType: 'GROUP_1_5', capacity: 5, status: 'SCHEDULED' },
      { id: 'as-2', date: '2026-07-29', startTime: '18:00', endTime: '19:00', coachId: 'pt-1', packageType: 'SEMI_PRIVATE_1_2', capacity: 2, status: 'SCHEDULED' },
    ];
    expect(getScheduleIssues([], assignments)).toContain('Có PT bị phân trùng ca');
  });

  it('chấp nhận booking được gán đúng loại gói và sức chứa', () => {
    const assignments: SlotAssignment[] = [{ id: 'as-1', date: '2026-07-29', startTime: '18:00', endTime: '19:00', coachId: 'pt-1', packageType: 'GROUP_1_5', capacity: 5, status: 'SCHEDULED' }];
    const bookings: Booking[] = [{ id: 'bk-1', customerId: 'cus-1', packageId: 'pkg-1', packageType: 'GROUP_1_5', date: '2026-07-29', startTime: '18:00', endTime: '19:00', status: 'ASSIGNED', classSessionId: 'as-1', assignedCoachId: 'pt-1' }];
    expect(getScheduleIssues(bookings, assignments)).toEqual([]);
  });
});
