export const DOMAIN_SCHEMA_VERSION = '2.0.0' as const;

export type EntityId = string;
export type CustomerId = EntityId;
export type CustomerPackageId = EntityId;
export type BookingId = EntityId;
export type ClassSessionId = EntityId;
export type CoachId = EntityId;
export type CoachAvailabilityId = EntityId;
export type CoachChangeRequestId = EntityId;
export type CoachShiftRequestId = EntityId;
export type ScheduleWeekId = EntityId;
export type FinalAssessmentId = EntityId;
export type ISODate = string;
export type ISODateTime = string;
export type LocalTime = string;

/*
 * API contracts
 *
 * These names mirror Spring Boot. UI read models are kept below because the
 * applications intentionally use localized fields such as date/startTime.
 */
export const PACKAGE_PLAN_CODES = [
  'GROUP_1_TO_5',
  'SMALL_GROUP_1_TO_2',
  'PERSONAL_1_TO_1',
] as const;
export type PackagePlanCode = typeof PACKAGE_PLAN_CODES[number];

export const API_CUSTOMER_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export type ApiCustomerStatus = typeof API_CUSTOMER_STATUSES[number];

export const CUSTOMER_PACKAGE_STATUSES = [
  'ACTIVE',
  'PAUSED',
  'AWAITING_ASSESSMENT',
  'COMPLETED',
  'CANCELLED',
] as const;
export type CustomerPackageStatus = typeof CUSTOMER_PACKAGE_STATUSES[number];

export const BOOKING_STATUSES = [
  'REGISTERED',
  'ASSIGNED',
  'CHECKED_IN',
  'COMPLETED',
  'CANCELLED',
  'NO_SHOW',
  'EXPIRED',
] as const;
export type BookingStatus = typeof BOOKING_STATUSES[number];

export const COACH_EMPLOYMENT_TYPES = ['FULL_TIME', 'PART_TIME'] as const;
export type CoachEmploymentType = typeof COACH_EMPLOYMENT_TYPES[number];

export const API_COACH_STATUSES = ['ACTIVE', 'INACTIVE'] as const;
export type ApiCoachStatus = typeof API_COACH_STATUSES[number];

export const COACH_CHANGE_REQUEST_TYPES = ['EMPLOYMENT_TYPE', 'LEAVE'] as const;
export type CoachChangeRequestType = typeof COACH_CHANGE_REQUEST_TYPES[number];

export const REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type RequestStatus = typeof REQUEST_STATUSES[number];
export type CoachChangeRequestStatus = RequestStatus;

export const SCHEDULE_WEEK_STATUSES = [
  'PLANNED',
  'PT_AVAILABILITY_OPEN',
  'PREPARING_CUSTOMER_BOOKING',
  'CUSTOMER_BOOKING_OPEN',
  'SCHEDULING',
  'PUBLISHED',
  'IN_PROGRESS',
  'COMPLETED',
] as const;
export type ScheduleWeekStatus = typeof SCHEDULE_WEEK_STATUSES[number];

export const API_CLASS_SESSION_STATUSES = [
  'DRAFT',
  'PUBLISHED',
  'IN_PROGRESS',
  'CLOSED',
] as const;
export type ApiClassSessionStatus = typeof API_CLASS_SESSION_STATUSES[number];

export const CUSTOMER_SLOT_STATES = [
  'NOT_OPEN',
  'BOOKING_OPEN',
  'REGISTERED',
  'AVAILABLE',
  'FULL',
  'LOCKED',
] as const;
export type CustomerSlotState = typeof CUSTOMER_SLOT_STATES[number];

export const FINAL_ASSESSMENT_STATUSES = [
  'DRAFT',
  'SUBMITTED',
  'APPROVED',
  'REJECTED',
] as const;
export type FinalAssessmentStatus = typeof FINAL_ASSESSMENT_STATUSES[number];

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER';
export type PaymentStatus = 'PAID';

export type BodyMeasurement = {
  heightCm: number;
  weightKg: number;
  bodyFatPercentage?: number | null;
  muscleMassKg?: number | null;
  visceralFatLevel?: number | null;
  bustCm?: number | null;
  waistCm?: number | null;
  abdomenCm?: number | null;
  hipCm?: number | null;
  thighCm?: number | null;
  armCm?: number | null;
};

export type ApiCustomer = {
  id: CustomerId;
  userAccountId: EntityId;
  branchId: EntityId;
  phone: string;
  fullName: string;
  dateOfBirth: ISODate;
  status: ApiCustomerStatus;
  createdAt: ISODateTime;
};

export type ApiCustomerPackage = {
  id: CustomerPackageId;
  customerId: CustomerId;
  packagePlanId: EntityId;
  planCode: PackagePlanCode;
  planName: string;
  priceVnd: number;
  totalSessions: number;
  completedSessions: number;
  status: CustomerPackageStatus;
  initialMeasurement: BodyMeasurement;
  activatedAt: ISODateTime;
  pausedAt?: ISODateTime | null;
  completedAt?: ISODateTime | null;
};

export type ApiCoach = {
  id: CoachId;
  userAccountId: EntityId;
  branchId: EntityId;
  phone: string;
  fullName: string;
  employmentType: CoachEmploymentType;
  status: ApiCoachStatus;
  createdAt: ISODateTime;
};

export type CoachAvailability = {
  id: CoachAvailabilityId;
  coachId: CoachId;
  startsAt: ISODateTime;
  endsAt: ISODateTime;
  createdAt?: ISODateTime;
};

export type CoachChangeRequest = {
  id: CoachChangeRequestId;
  coachId: CoachId;
  branchId: EntityId;
  type: CoachChangeRequestType;
  targetEmploymentType?: CoachEmploymentType | null;
  startsAt?: ISODateTime | null;
  endsAt?: ISODateTime | null;
  reason: string;
  status: RequestStatus;
  reviewedBy?: EntityId | null;
  reviewedAt?: ISODateTime | null;
  reviewReason?: string | null;
  createdAt: ISODateTime;
};

export type ScheduleWeek = {
  id: ScheduleWeekId;
  branchId: EntityId;
  weekStart: ISODate;
  weekEnd: ISODate;
  status: ScheduleWeekStatus;
  publishedAt?: ISODateTime | null;
};

export type ApiBooking = {
  id: BookingId;
  scheduleWeekId: ScheduleWeekId;
  customerId: CustomerId;
  customerPackageId: CustomerPackageId;
  branchId: EntityId;
  classSessionId?: ClassSessionId | null;
  coachId?: CoachId | null;
  coachName?: string | null;
  planCode: PackagePlanCode;
  planCapacity: number;
  startsAt: ISODateTime;
  endsAt: ISODateTime;
  status: BookingStatus;
  cancellationReason?: string | null;
};

export type ApiClassSession = {
  id: ClassSessionId;
  scheduleWeekId: ScheduleWeekId;
  branchId: EntityId;
  coachId?: CoachId | null;
  planCode: PackagePlanCode;
  capacity: number;
  startsAt: ISODateTime;
  endsAt: ISODateTime;
  status: ApiClassSessionStatus;
  assignedBookingCount: number;
  closedAt?: ISODateTime | null;
};

export type ApiFinalAssessment = {
  id: FinalAssessmentId;
  customerPackageId: CustomerPackageId;
  status: FinalAssessmentStatus;
  assignedCoachId?: CoachId | null;
  comment?: string | null;
  initialMeasurement: BodyMeasurement;
  finalMeasurement?: BodyMeasurement | null;
  submittedAt?: ISODateTime | null;
  reviewedAt?: ISODateTime | null;
  reviewReason?: string | null;
};

export type ApiPayment = {
  id: EntityId;
  customerId: CustomerId;
  customerPackageId: CustomerPackageId;
  amountVnd: number;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  paidAt: ISODateTime;
  confirmedBy: EntityId;
};

export type ApiAuditLog = {
  id: EntityId;
  actorId?: EntityId | null;
  branchId?: EntityId | null;
  action: string;
  targetType: string;
  targetId: EntityId;
  beforeState?: unknown;
  afterState?: unknown;
  reason?: string | null;
  createdAt: ISODateTime;
};

export type ApiDomainSnapshot = {
  customers: ApiCustomer[];
  packages: ApiCustomerPackage[];
  coaches: ApiCoach[];
  coachAvailabilities: CoachAvailability[];
  coachChangeRequests: CoachChangeRequest[];
  scheduleWeeks: ScheduleWeek[];
  bookings: ApiBooking[];
  classSessions: ApiClassSession[];
  assessments: ApiFinalAssessment[];
  payments: ApiPayment[];
  auditLogs: ApiAuditLog[];
};

export const PACKAGE_PLAN_CAPACITY: Record<PackagePlanCode, number> = {
  GROUP_1_TO_5: 5,
  SMALL_GROUP_1_TO_2: 2,
  PERSONAL_1_TO_1: 1,
};

export const API_CLASS_SESSION_STATUS_TRANSITIONS: Record<ApiClassSessionStatus, readonly ApiClassSessionStatus[]> = {
  DRAFT: ['PUBLISHED'],
  PUBLISHED: ['IN_PROGRESS'],
  IN_PROGRESS: ['CLOSED'],
  CLOSED: ['IN_PROGRESS'],
};

/*
 * UI read models (backwards compatible)
 *
 * These are derived from API entities in AdminStore/App and must never be sent
 * directly to Spring Boot.
 */
export type PackageType = 'GROUP_1_5' | 'SEMI_PRIVATE_1_2' | 'PRIVATE_1_1';
export type CustomerStatus = 'ACTIVE' | 'PAUSED' | 'LOCKED';
export type PackageStatus = CustomerPackageStatus;
export type CoachStatus = 'ACTIVE' | 'LOCKED';
export type ScheduleStatus = 'DRAFT' | 'READY' | 'PUBLISHED';
export type ClassSessionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'CLOSED' | 'REOPENED' | 'CANCELLED';
export type AssessmentStatus = 'PENDING' | 'SUBMITTED' | 'APPROVED' | 'REJECTED';

export type BodyMeasures = {
  weight: number;
  chest: number;
  waist: number;
  hip: number;
};

export type Customer = {
  id: CustomerId;
  code: string;
  name: string;
  phone: string;
  birthDate: ISODate;
  goal: string;
  health: string;
  joinedAt: ISODate;
  status: CustomerStatus;
  currentPackageId: CustomerPackageId;
};

export type CustomerPackage = {
  id: CustomerPackageId;
  customerId: CustomerId;
  type: PackageType;
  totalSessions: number;
  salePrice: number;
  purchasedAt: ISODate;
  initialMeasures: BodyMeasures;
  completedSessions: number;
  reservedSessions: number;
  status: PackageStatus;
  pausedAt?: ISODateTime;
  completedAt?: ISODateTime;
};

export type Coach = {
  id: CoachId;
  code: string;
  name: string;
  phone: string;
  employment: CoachEmploymentType;
  status: CoachStatus;
  maxSlotsPerDay: number;
};

export type CoachShiftRequest = {
  id: CoachShiftRequestId;
  coachId: CoachId;
  date: ISODate;
  startTime: LocalTime;
  endTime?: LocalTime;
  submittedAt: ISODateTime;
  status: RequestStatus;
  rejectReason?: string;
};

export type Booking = {
  id: BookingId;
  customerId: CustomerId;
  packageId: CustomerPackageId;
  packageType: PackageType;
  date: ISODate;
  startTime: LocalTime;
  endTime: LocalTime;
  status: BookingStatus;
  classSessionId?: ClassSessionId;
  assignedCoachId?: CoachId;
  cancellationReason?: string;
  createdAt?: ISODateTime;
};

export type ClassSession = {
  id: ClassSessionId;
  date: ISODate;
  startTime: LocalTime;
  endTime: LocalTime;
  coachId: CoachId;
  packageType: PackageType;
  capacity: number;
  status: ClassSessionStatus;
  closedAt?: ISODateTime;
  closedNote?: string;
  reopenedAt?: ISODateTime;
  reopenReason?: string;
  reopenCount?: number;
};

export type FinalAssessment = {
  id: FinalAssessmentId;
  customerId: CustomerId;
  packageId: CustomerPackageId;
  status: AssessmentStatus;
  before: BodyMeasures;
  after?: BodyMeasures;
  summary?: string;
  nextStep?: string;
  assignedCoachId?: CoachId;
  submittedAt?: ISODateTime;
  approvedAt?: ISODateTime;
  approvedBy?: string;
};

export type Payment = {
  id: EntityId;
  customerId: CustomerId;
  packageId: CustomerPackageId;
  amount: number;
  method: 'CASH' | 'TRANSFER';
  createdAt: ISODateTime;
  confirmedBy: string;
};

export type AuditLog = {
  id: EntityId;
  createdAt: ISODateTime;
  actor: string;
  action: string;
  target: string;
  detail: string;
};

export type DomainSnapshot = {
  customers: Customer[];
  packages: CustomerPackage[];
  coaches: Coach[];
  shiftRequests: CoachShiftRequest[];
  bookings: Booking[];
  classSessions: ClassSession[];
  assessments: FinalAssessment[];
  payments: Payment[];
  auditLogs: AuditLog[];
};

export const PACKAGE_CAPACITY: Record<PackageType, number> = {
  GROUP_1_5: 5,
  SEMI_PRIVATE_1_2: 2,
  PRIVATE_1_1: 1,
};

export const PACKAGE_STATUS_TRANSITIONS: Record<PackageStatus, readonly PackageStatus[]> = {
  ACTIVE: ['PAUSED', 'AWAITING_ASSESSMENT', 'CANCELLED'],
  PAUSED: ['ACTIVE', 'CANCELLED'],
  AWAITING_ASSESSMENT: ['COMPLETED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const CUSTOMER_PACKAGE_STATUS_TRANSITIONS = PACKAGE_STATUS_TRANSITIONS;

export const BOOKING_STATUS_TRANSITIONS: Record<BookingStatus, readonly BookingStatus[]> = {
  REGISTERED: ['ASSIGNED', 'CANCELLED', 'EXPIRED'],
  ASSIGNED: ['REGISTERED', 'CHECKED_IN', 'NO_SHOW', 'CANCELLED'],
  CHECKED_IN: ['COMPLETED', 'NO_SHOW'],
  COMPLETED: ['CHECKED_IN'],
  CANCELLED: [],
  NO_SHOW: ['CHECKED_IN'],
  EXPIRED: [],
};

export const CLASS_SESSION_STATUS_TRANSITIONS: Record<ClassSessionStatus, readonly ClassSessionStatus[]> = {
  SCHEDULED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['CLOSED'],
  CLOSED: ['REOPENED'],
  REOPENED: ['CLOSED'],
  CANCELLED: [],
};
