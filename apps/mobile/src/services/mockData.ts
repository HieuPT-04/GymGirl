import type { BackendCoach, BackendCustomerProfile, AuthSession } from './backendApi';
import { weekDays, workTimeSlots, type ClassSessionHistory, type FinalAssessment, type HistoryBooking, type Measurement, type PtWorkSchedule, type ScheduleBooking, type TrainingSlot } from '../data';

export const MOCK_SESSION: AuthSession = {
  accessToken: 'local-demo-access',
  refreshToken: 'local-demo-refresh',
  accessExpiresAt: '2099-01-01T00:00:00.000Z',
  refreshExpiresAt: '2099-01-01T00:00:00.000Z',
  passwordChangeRequired: false,
};

export const MOCK_CUSTOMER_PROFILE = {
  customer: {
    id: 'local-customer-1', fullName: 'Khách Demo', phone: '0901111111', dateOfBirth: '1998-04-18', status: 'ACTIVE',
    healthProfile: { medicalConditions: '', injuryHistory: 'Đau gối nhẹ', healthNote: 'Mục tiêu giảm mỡ, tăng cơ nhẹ' },
  },
  currentPackage: {
    id: 'local-package-1', planCode: 'GROUP_1_TO_5', planName: 'Gói nhóm 1:5', capacity: 5, totalSessions: 12,
    completedSessions: 4, remainingSessions: 8, status: 'ACTIVE', activatedAt: '2026-08-01T09:00:00+07:00', createdAt: '2026-08-01T09:00:00+07:00',
    initialMeasurement: { heightCm: 163, weightKg: 60, bodyFatPercentage: 30, muscleMassKg: 24, bustCm: 90, waistCm: 72, hipCm: 96 },
    goal: { note: 'Giảm mỡ, tăng cơ nhẹ' },
  },
  packageHistory: [], finalAssessments: [],
} as unknown as BackendCustomerProfile;

const day = weekDays[0];
const formatSlot = (slot: typeof workTimeSlots[number], index: number): TrainingSlot => {
  const total = index >= 17 && index <= 19 ? 1 : index === 16 ? 2 : 5;
  const available = index === 8 ? 2 : index === 12 ? 1 : index === 13 ? 4 : total;
  const availableCount = Number(available);
  return { id: `local-slot-${day.id}-${slot.id}`, fullDate: day.fullDate, time: slot.time, endTime: slot.endTime, available: availableCount, total, status: availableCount === 0 ? 'full' : availableCount < total ? 'busy' : 'available', note: availableCount === total ? 'Còn chỗ' : `${availableCount} chỗ còn lại`, packageType: 'GROUP_1_5' };
};
export const MOCK_SLOTS = workTimeSlots.map(formatSlot);

const bookingBase = (id: string, fullDate: string, time: string, slotId: string, customerName: string, rawStatus: ScheduleBooking['rawStatus']): ScheduleBooking => ({
  id, customerName, slotId, date: fullDate.slice(0, 2), fullDate, month: `THÁNG ${Number(fullDate.slice(3, 5))}`,
  day: day.fullLabel, time, room: 'Đang sắp xếp PT', coach: 'PT sẽ được thông báo', status: rawStatus === 'ASSIGNED' ? 'Đã xác nhận' : 'Đã đăng ký', rawStatus,
  packageType: 'GROUP_1_5', packageImpact: 'Sẽ trừ 1 buổi khi hoàn thành', checkInWindow: 'Có mặt trước giờ tập 15 phút',
});
export const MOCK_UPCOMING: ScheduleBooking[] = [bookingBase('local-booking-1', day.fullDate, '08:00 — 09:00', `local-slot-${day.id}-slot-8`, 'Tôi', 'REGISTERED')];
export const MOCK_CUSTOMER_MEASUREMENTS: Measurement[] = [{ id: 'local-measurement-1', date: '01.08.2026', weight: '60 kg', waist: '72 cm', session: 'Đầu gói' }];
export const MOCK_CUSTOMER_HISTORY: HistoryBooking[] = [
  { id: 'local-history-1', date: '20.08.2026', time: '18:00', result: 'Hoàn thành', note: 'Thân dưới · Sức bền' },
  { id: 'local-history-2', date: '18.08.2026', time: '17:00', result: 'Hoàn thành', note: 'Toàn thân · Cardio' },
];
export const MOCK_CUSTOMER_ASSESSMENTS: FinalAssessment[] = [{ id: 'local-assessment-1', customerName: 'Khách Demo', initials: 'KD', packageName: 'Gói nhóm 1:5', totalSessions: 12, status: 'AWAITING_ASSESSMENT', initial: { weight: 60, bodyFat: 30, muscle: 24, chest: 90, waist: 72, hip: 96, height: 163 } }];

export const MOCK_PT_PROFILE = { id: 'local-coach-1', userAccountId: 'local-user-pt', branchId: 'local-branch', fullName: 'Ngọc Lan', phone: '0909999999', employmentType: 'PART_TIME', status: 'ACTIVE', createdAt: '2026-01-01T00:00:00Z' } as unknown as BackendCoach;
export const MOCK_PT_BOOKINGS: ScheduleBooking[] = [
  { ...bookingBase('local-pt-booking-1', day.fullDate, '17:00 — 18:00', 'local-class-1', 'Minh Anh', 'ASSIGNED'), classSessionId: 'local-class-1', coach: 'PT Ngọc Lan', room: 'Phòng 1' },
  { ...bookingBase('local-pt-booking-2', day.fullDate, '17:00 — 18:00', 'local-class-1', 'Ngọc Anh', 'ASSIGNED'), classSessionId: 'local-class-1', coach: 'PT Ngọc Lan', room: 'Phòng 1' },
];
export const MOCK_PT_HISTORY: ClassSessionHistory[] = [{ id: 'local-history-class-1', date: day.fullDate, time: '18:00 — 19:00', packageName: 'Gói nhóm 1:5', coach: 'PT Ngọc Lan', attended: 4, noShow: 0, note: 'Buổi tập mẫu đã chốt', completedAt: '20.08.2026', members: [] }];
export const MOCK_PT_ASSESSMENTS: FinalAssessment[] = [{ id: 'local-pt-assessment-1', customerName: 'Thanh Hà', initials: 'TH', packageName: 'Gói cá nhân 1:1', totalSessions: 12, status: 'AWAITING_ASSESSMENT', initial: { weight: 58, bodyFat: 28, muscle: 25, chest: 88, waist: 70, hip: 94, height: 162 } }];
export const MOCK_PT_SCHEDULE: PtWorkSchedule = Object.fromEntries(weekDays.map((item) => [item.fullLabel, ['17:00 — 18:00', '18:00 — 19:00']])) as PtWorkSchedule;
export const MOCK_NOTIFICATIONS = [{ id: 'local-notification-1', title: 'Lịch tập đã đăng ký', body: 'Phòng gym đang sắp xếp PT cho buổi tập của bạn.', createdAt: '2026-08-22T08:00:00+07:00', readAt: null }];
