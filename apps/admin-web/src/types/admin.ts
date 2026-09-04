import type {
  ClassSession,
  CoachShiftRequest,
  PackageType,
} from '@women-gym/contracts';

export type {
  AssessmentStatus,
  AuditLog,
  BodyMeasures,
  Booking,
  BookingId,
  BookingStatus,
  ClassSession,
  ClassSessionId,
  ClassSessionStatus,
  Coach,
  CoachEmploymentType,
  CoachId,
  CoachShiftRequest,
  CoachStatus,
  Customer,
  CustomerId,
  CustomerPackage,
  CustomerPackageId,
  CustomerStatus,
  DomainSnapshot,
  FinalAssessment,
  FinalAssessmentId,
  ISODate,
  ISODateTime,
  LocalTime,
  PackageStatus,
  PackageType,
  Payment,
  RequestStatus,
  ScheduleStatus,
} from '@women-gym/contracts';

/** Tên tương thích trong Admin; entity chuẩn là CoachShiftRequest. */
export type CoachScheduleRequest = CoachShiftRequest;

/** @deprecated Dùng ClassSession. Giữ alias trong giai đoạn chuyển đổi màn hình cũ. */
export type SlotAssignment = ClassSession;

export type GymSettings = {
  gymName: string;
  phone: string;
  address: string;
  openHour: number;
  closeHour: number;
  lateBookingMinutes: number;
  cancellationHours: number;
  noShowDeductsSession: boolean;
  publishAnytime: boolean;
  publishDayOffset: number | null;
  publishStartTime: string | null;
  publishEndTime: string | null;
  packageTransferFeeVnd: number;
};

export const packageMeta: Record<PackageType, { name: string; shortName: string; capacity: number; listPrice: number }> = {
  GROUP_1_5: { name: 'Gói nhóm 1:5', shortName: 'Nhóm 1:5', capacity: 5, listPrice: 2_600_000 },
  SEMI_PRIVATE_1_2: { name: 'Gói nhóm nhỏ 1:2', shortName: 'Nhóm nhỏ 1:2', capacity: 2, listPrice: 3_600_000 },
  PRIVATE_1_1: { name: 'Gói cá nhân 1:1', shortName: 'Cá nhân 1:1', capacity: 1, listPrice: 5_600_000 },
};

export const DEFAULT_OPEN_HOUR = 5;
export const DEFAULT_CLOSE_HOUR = 22;
export const timeSlots = Array.from({ length: DEFAULT_CLOSE_HOUR - DEFAULT_OPEN_HOUR }, (_, index) => `${String(index + DEFAULT_OPEN_HOUR).padStart(2, '0')}:00`);
export const openingHoursLabel = `${String(DEFAULT_OPEN_HOUR).padStart(2, '0')}:00–${String(DEFAULT_CLOSE_HOUR).padStart(2, '0')}:00`;
export const buildTimeSlots = (openHour: number, closeHour: number) =>
  Array.from({ length: Math.max(closeHour - openHour, 0) }, (_, index) => `${String(index + openHour).padStart(2, '0')}:00`);
export const formatOpeningHours = (openHour: number, closeHour: number) =>
  `${String(openHour).padStart(2, '0')}:00–${String(closeHour).padStart(2, '0')}:00`;
