import type { BookingStatus, CoachEmploymentType, PackageStatus, PackageType } from './domain/contracts';

export type { BookingStatus, PackageStatus, PackageType } from './domain/contracts';

export type SlotStatus = 'available' | 'busy' | 'full' | 'unavailable';

export type PtScheduleStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'PUBLISHED' | 'CANCELLED';
export type PtEmploymentType = CoachEmploymentType;
export type PtEmploymentChangeRequest = { target: PtEmploymentType; status: 'PENDING' };
export type PtScheduleChangeRequest = {
  id: string;
  type: 'AVAILABILITY' | 'SHIFT_CHANGE';
  day: string;
  slots: string[];
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  startsAt?: string;
  endsAt?: string;
  reason?: string;
  createdAt?: string;
  reviewedAt?: string | null;
  reviewReason?: string | null;
};
export type PtWorkSchedule = Record<string, string[]>;
export type ClassSessionHistory = { id: string; date: string; time: string; packageName: string; coach: string; attended: number; noShow: number; note: string; completedAt: string; sourceClassId?: string; members: { id: string; name: string; status: 'CHECKED_IN' | 'NO_SHOW' }[]; adjustments?: { at: string; reason: string }[] };

export type TrainingSlot = {
  id: string;
  fullDate?: string;
  time: string;
  endTime: string;
  available: number;
  total: number;
  status: SlotStatus;
  note: string;
  packageType: PackageType;
  bookingStatus?: BookingStatus;
};

export type ScheduleBooking = {
  id: string;
  classSessionId?: string;
  customerName: string;
  slotId?: string;
  date: string;
  fullDate: string;
  month: string;
  day: string;
  time: string;
  room: string;
  coach: string;
  status: 'Đã xác nhận' | 'Đã đăng ký';
  rawStatus: BookingStatus;
  packageType: PackageType;
  packageImpact: string;
  checkInWindow: string;
};

export type HistoryBooking = {
  id: string;
  date: string;
  time: string;
  result: string;
  note: string;
};

export type Measurement = {
  id: string;
  date: string;
  weight: string;
  waist: string;
  session: string;
};

export type FinalAssessment = {
  id: string;
  customerName: string;
  initials: string;
  packageName: string;
  totalSessions: number;
  status: 'AWAITING_ASSESSMENT' | 'SUBMITTED' | 'COMPLETED';
  initial: { weight: number; bodyFat: number; muscle: number; chest: number; waist: number; hip: number; height: number };
  final?: { weight: number; bodyFat: number; muscle: number; chest: number; waist: number; hip: number };
  completedAt?: string;
};

const weekDayLabels = [
  { id: 'mon', label: 'T2', fullLabel: 'Thứ Hai' },
  { id: 'tue', label: 'T3', fullLabel: 'Thứ Ba' },
  { id: 'wed', label: 'T4', fullLabel: 'Thứ Tư' },
  { id: 'thu', label: 'T5', fullLabel: 'Thứ Năm' },
  { id: 'fri', label: 'T6', fullLabel: 'Thứ Sáu' },
  { id: 'sat', label: 'T7', fullLabel: 'Thứ Bảy' },
  { id: 'sun', label: 'CN', fullLabel: 'Chủ Nhật' },
] as const;

export type WeekDay = {
  id: string;
  label: string;
  fullLabel: string;
  date: string;
  fullDate: string;
};

const today = new Date();
const monday = new Date(today);
monday.setHours(0, 0, 0, 0);
monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));

export const weekDays: WeekDay[] = weekDayLabels.map((day, index) => {
  const value = new Date(monday);
  value.setDate(monday.getDate() + index);
  const date = value.getDate().toString().padStart(2, '0');
  const month = (value.getMonth() + 1).toString().padStart(2, '0');
  return { ...day, date, fullDate: `${date}.${month}.${value.getFullYear()}` };
});

const padHour = (hour: number) => `${hour.toString().padStart(2, '0')}:00`;

export const workTimeSlots = Array.from({ length: 17 }, (_, index) => {
  const hour = index + 5;
  return {
    id: `slot-${hour}`,
    time: padHour(hour),
    endTime: padHour(hour + 1),
  };
});
