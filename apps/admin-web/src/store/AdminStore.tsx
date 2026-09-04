import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { toast } from 'sonner';
import { apiErrorMessage, backend, type BackendAuditLog, type BackendBookingDemand, type BackendClassSession, type BackendCoachChangeRequest, type BackendCustomer, type BackendFinalAssessmentQueueItem, type BackendNotification, type BackendScheduleOperations, type BackendScheduleWeek } from '../services/api';
import { packageMeta, type AuditLog, type BodyMeasures, type Booking, type Coach, type CoachScheduleRequest, type Customer, type CustomerPackage, type FinalAssessment, type GymSettings, type PackageType, type Payment, type ScheduleStatus, type SlotAssignment } from '../types/admin';
import { canUsePackage } from '../utils/payments';
import { isCoachAvailable } from '../utils/scheduling';
import { buildOperationWeek, type OperationDay } from '../utils/week';

type MeasuresWithHeight = BodyMeasures & { height: number };
type CreateCustomerInput = Pick<Customer, 'name' | 'phone' | 'birthDate' | 'goal' | 'health' | 'joinedAt'> & { packageType: PackageType; paymentMethod: Payment['method']; initialMeasures: MeasuresWithHeight };
type PurchaseNextPackageInput = { packageType: PackageType; paymentMethod: Payment['method']; purchasedAt: string; initialMeasures: MeasuresWithHeight };
type CreateCoachInput = { name: string; phone: string; employment: Coach['employment'] };
type UpdateCoachInput = Pick<Coach, 'name' | 'employment' | 'status'>;
export type ScheduleWeekView = {
  id: string;
  weekStart: string;
  weekEnd: string;
  status: BackendScheduleWeek['status'];
  scheduleStatus: ScheduleStatus;
  operationWeek: OperationDay[];
  bookings: Booking[];
  assignments: SlotAssignment[];
};

type AdminStoreValue = {
  customers: Customer[];
  packages: CustomerPackage[];
  coaches: Coach[];
  scheduleRequests: CoachScheduleRequest[];
  coachChangeRequests: BackendCoachChangeRequest[];
  bookings: Booking[];
  assignments: SlotAssignment[];
  bookingDemands: BackendBookingDemand[];
  assessments: FinalAssessment[];
  payments: Payment[];
  auditLogs: AuditLog[];
  notifications: BackendNotification[];
  unreadNotificationCount: number;
  settings: GymSettings;
  scheduleStatus: ScheduleStatus;
  operationWeek: OperationDay[];
  demandScheduleWeekId: string;
  scheduleWeekViews: ScheduleWeekView[];
  addCustomer: (input: CreateCustomerInput) => Promise<boolean>;
  addCoach: (input: CreateCoachInput) => Promise<boolean>;
  updateCoach: (id: string, input: UpdateCoachInput) => Promise<boolean>;
  purchaseNextPackage: (customerId: string, input: PurchaseNextPackageInput) => Promise<boolean>;
  setCustomerStatus: (id: string, status: Customer['status']) => Promise<void>;
  setPackageStatus: (id: string, status: CustomerPackage['status']) => Promise<void>;
  reviewCoachChangeRequest: (id: string, decision: 'APPROVED' | 'REJECTED', reason: string) => Promise<boolean>;
  reassignClassCoach: (classSessionId: string, coachId: string, scheduleWeekId?: string) => Promise<boolean>;
  assignCoach: (date: string, startTime: string, coachId: string, packageType: PackageType) => Promise<boolean>;
  removeAssignment: (id: string) => Promise<void>;
  reopenClassSession: (id: string, reason: string) => Promise<boolean>;
  createSupplementalClass: (scheduleWeekId: string, input: { date: string; startTime: string; coachId: string; packageType: PackageType; reason: string }) => Promise<string | null>;
  publishSchedule: () => Promise<boolean>;
  assignAssessmentCoach: (id: string, coachId: string) => Promise<boolean>;
  approveAssessment: (id: string) => Promise<boolean>;
  rejectAssessment: (id: string, reason: string) => Promise<boolean>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  updateOperationSettings: (input: { openingStart: string; openingEnd: string; publishAnytime: boolean; publishDayOffset: number | null; publishStartTime: string | null; publishEndTime: string | null; packageTransferFeeVnd?: number }) => Promise<boolean>;
  updatePackageTransferFee: (packageTransferFeeVnd: number) => Promise<boolean>;
};

const AdminStore = createContext<AdminStoreValue | null>(null);
const defaultSettings: GymSettings = {
  gymName: 'HP Fitness',
  phone: '',
  address: '',
  openHour: 5,
  closeHour: 22,
  lateBookingMinutes: 0,
  cancellationHours: 0,
  noShowDeductsSession: true,
  publishAnytime: false,
  publishDayOffset: -1,
  publishStartTime: '18:00',
  publishEndTime: '22:00',
  packageTransferFeeVnd: 0,
};
const normalizeOpeningHours = (openingStart?: string | null, openingEnd?: string | null) => {
  const openHour = Number(openingStart?.slice(0, 2));
  const closeHour = Number(openingEnd?.slice(0, 2));
  if (!Number.isInteger(openHour)
    || !Number.isInteger(closeHour)
    || openHour < 0
    || closeHour > 24
    || openHour >= closeHour) {
    return { openHour: 5, closeHour: 22 };
  }
  return { openHour, closeHour };
};
const activeBooking = (booking: Booking) => !['CANCELLED', 'NO_SHOW'].includes(booking.status);
const packageTypeFromApi = (code: string): PackageType => code === 'GROUP_1_TO_5' ? 'GROUP_1_5' : code === 'SMALL_GROUP_1_TO_2' ? 'SEMI_PRIVATE_1_2' : 'PRIVATE_1_1';
const planCodeFromPackageType = (type: PackageType) => type === 'GROUP_1_5' ? 'GROUP_1_TO_5' : type === 'SEMI_PRIVATE_1_2' ? 'SMALL_GROUP_1_TO_2' : 'PERSONAL_1_TO_1';
const businessParts = (value: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  return { date: `${pick('year')}-${pick('month')}-${pick('day')}`, time: `${pick('hour')}:${pick('minute')}` };
};
const slotInstant = (date: string, time: string) => `${date}T${time}:00+07:00`;
const sessionStatusFromApi = (status: BackendClassSession['status']): SlotAssignment['status'] => status === 'IN_PROGRESS' ? 'IN_PROGRESS' : status === 'CLOSED' ? 'CLOSED' : 'SCHEDULED';
const scheduleStatusFromApi = (status: string): ScheduleStatus =>
  ['PUBLISHED', 'IN_PROGRESS', 'COMPLETED'].includes(status) ? 'PUBLISHED' : 'DRAFT';
const mapOperations = (operations: BackendScheduleOperations) => {
  const sessionById = new Map(operations.sessions.map((item) => [item.id, item]));
  const assignments = operations.sessions.filter((item) => item.coachId).map((item) => {
    const starts = businessParts(item.startsAt);
    const ends = businessParts(item.endsAt);
    return {
      id: item.id,
      date: starts.date,
      startTime: starts.time,
      endTime: ends.time,
      coachId: item.coachId!,
      packageType: packageTypeFromApi(item.planCode),
      capacity: item.capacity,
      status: sessionStatusFromApi(item.status),
    } satisfies SlotAssignment;
  });
  const bookings = operations.bookings.map((item) => {
    const starts = businessParts(item.startsAt);
    const ends = businessParts(item.endsAt);
    const session = item.classSessionId ? sessionById.get(item.classSessionId) : undefined;
    return {
      id: item.id,
      customerId: item.customerId,
      packageId: item.customerPackageId,
      packageType: packageTypeFromApi(item.planCode),
      date: starts.date,
      startTime: starts.time,
      endTime: ends.time,
      status: item.status,
      classSessionId: item.classSessionId ?? undefined,
      assignedCoachId: session?.coachId ?? undefined,
    } satisfies Booking;
  });
  return { assignments, bookings };
};
const scheduleWeekViewFromApi = (operations: BackendScheduleOperations): ScheduleWeekView => {
  const mapped = mapOperations(operations);
  return {
    id: operations.week.id,
    weekStart: operations.week.weekStart,
    weekEnd: operations.week.weekEnd,
    status: operations.week.status,
    scheduleStatus: scheduleStatusFromApi(operations.week.status),
    operationWeek: buildOperationWeek(operations.week.weekStart),
    ...mapped,
  };
};
const assessmentFromApi = (item: BackendFinalAssessmentQueueItem): FinalAssessment => {
  const initial = item.customerPackage.initialMeasurement;
  const finalMeasurement = item.assessment?.finalMeasurement;
  return {
    id: item.assessment?.id ?? `pending-${item.customerPackage.id}`,
    customerId: item.customerId,
    packageId: item.customerPackage.id,
    status: item.assessment?.status === 'APPROVED' ? 'APPROVED' : item.assessment?.status === 'SUBMITTED' ? 'SUBMITTED' : item.assessment?.status === 'REJECTED' ? 'REJECTED' : 'PENDING',
    before: { weight: Number(initial.weightKg ?? 0), chest: Number(initial.bustCm ?? 0), waist: Number(initial.waistCm ?? 0), hip: Number(initial.hipCm ?? 0) },
    after: finalMeasurement ? { weight: Number(finalMeasurement.weightKg ?? 0), chest: Number(finalMeasurement.bustCm ?? 0), waist: Number(finalMeasurement.waistCm ?? 0), hip: Number(finalMeasurement.hipCm ?? 0) } : undefined,
    summary: item.assessment?.comment ?? undefined,
    nextStep: item.assessment?.reviewReason ?? undefined,
    assignedCoachId: item.assessment?.assignedCoachId ?? undefined,
    submittedAt: item.assessment?.submittedAt ?? undefined,
    approvedAt: item.assessment?.reviewedAt ?? undefined,
  };
};
const auditLogFromApi = (item: BackendAuditLog): AuditLog => ({
  id: item.id,
  createdAt: item.createdAt,
  actor: item.actorId ? `Tài khoản ${item.actorId.slice(0, 8)}` : 'Hệ thống',
  action: item.action,
  target: `${item.targetType} · ${item.targetId}`,
  detail: item.reason?.trim() || (item.afterState ? JSON.stringify(item.afterState) : 'Đã ghi nhận thay đổi trên Backend.'),
});
const loadAllCustomers = async (branchId: string): Promise<BackendCustomer[]> => {
  const firstPage = await backend.customers(branchId);
  if (firstPage.totalPages <= 1) return firstPage.content;
  const remainingPages = await Promise.all(
    Array.from({ length: firstPage.totalPages - 1 }, (_, index) =>
      backend.customers(branchId, '', index + 1, firstPage.size)),
  );
  return [firstPage, ...remainingPages].flatMap((page) => page.content);
};

export function AdminStoreProvider({ children }: { children: ReactNode }) {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [packages, setPackages] = useState<CustomerPackage[]>([]);
  const [coaches, setCoaches] = useState<Coach[]>([]);
  const [scheduleRequests, setScheduleRequests] = useState<CoachScheduleRequest[]>([]);
  const [coachChangeRequests, setCoachChangeRequests] = useState<BackendCoachChangeRequest[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [assignments, setAssignments] = useState<SlotAssignment[]>([]);
  const [bookingDemands, setBookingDemands] = useState<BackendBookingDemand[]>([]);
  const [assessments, setAssessments] = useState<FinalAssessment[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [notifications, setNotifications] = useState<BackendNotification[]>([]);
  const [settings, setSettings] = useState(defaultSettings);
  const [scheduleStatus, setScheduleStatus] = useState<ScheduleStatus>('DRAFT');
  const [activeBranchId, setActiveBranchId] = useState('');
  const [activeScheduleWeekId, setActiveScheduleWeekId] = useState('');
  const [demandScheduleWeekId, setDemandScheduleWeekId] = useState('');
  const [operationWeek, setOperationWeek] = useState<OperationDay[]>([]);
  const [scheduleWeekViews, setScheduleWeekViews] = useState<ScheduleWeekView[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [loadNonce, setLoadNonce] = useState(0);

  const applyOperations = (operations: BackendScheduleOperations) => {
    const mapped = mapOperations(operations);
    setAssignments(mapped.assignments);
    setBookings(mapped.bookings);
    setScheduleStatus(scheduleStatusFromApi(operations.week.status));
    setScheduleWeekViews((items) => {
      const nextView = scheduleWeekViewFromApi(operations);
      const exists = items.some((item) => item.id === nextView.id);
      return (exists ? items.map((item) => item.id === nextView.id ? nextView : item) : [...items, nextView])
        .sort((left, right) => left.weekStart.localeCompare(right.weekStart));
    });
  };

  useEffect(() => {
    let disposed = false;
    setLoading(true);
    setLoadError('');
    void (async () => {
      try {
        const branches = await backend.branches();
        const branch = branches.find((item) => item.status === 'ACTIVE') ?? branches[0];
        if (!branch) throw new Error('Backend chưa có chi nhánh để vận hành.');
        setActiveBranchId(branch.id);
        const remoteCustomers = await loadAllCustomers(branch.id);
        const packageLists = await Promise.all(remoteCustomers.map((customer) => backend.customerPackages(customer.id)));
        const [remoteCoaches, weeks, remoteAssessments, remoteAuditLogs, remoteCoachChangeRequests, remoteSettings, remoteNotifications] = await Promise.all([
          backend.coaches(branch.id),
          backend.scheduleWeeks(branch.id),
          backend.finalAssessments(branch.id),
          backend.auditLogs(branch.id),
          backend.coachChangeRequests(branch.id),
          backend.operationSettings(branch.id),
          backend.notifications(),
        ]);
        const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
        const planningStatuses = ['PREPARING_CUSTOMER_BOOKING', 'CUSTOMER_BOOKING_OPEN', 'SCHEDULING'];
        const planningWeek = weeks.find((item) => item.weekStart > today && planningStatuses.includes(item.status))
          ?? weeks.find((item) => planningStatuses.includes(item.status))
          ?? weeks.find((item) => item.weekStart > today && item.status !== 'PUBLISHED' && item.status !== 'IN_PROGRESS' && item.status !== 'COMPLETED')
          ?? weeks.at(-1);
        if (planningWeek) setOperationWeek(buildOperationWeek(planningWeek.weekStart));
        const [allOperations, remoteBookingDemands] = await Promise.all([
          Promise.all(weeks.map((week) => backend.scheduleOperations(week.id))),
          planningWeek ? backend.bookingDemands(branch.id, planningWeek.id) : Promise.resolve([] as BackendBookingDemand[]),
        ]);
        const operations = planningWeek
          ? allOperations.find((item) => item.week.id === planningWeek.id) ?? null
          : null;
        const coachRanges = planningWeek ? await Promise.all(remoteCoaches.filter((coach) => coach.employmentType === 'PART_TIME').map(async (coach) => ({ coach, ranges: await backend.coachSchedule(coach.id, `${planningWeek.weekStart}T00:00:00+07:00`, `${planningWeek.weekEnd}T23:59:59+07:00`) }))) : [];
        if (disposed) return;
        const weekViews = allOperations.map(scheduleWeekViewFromApi)
          .sort((left, right) => left.weekStart.localeCompare(right.weekStart));
        const uniqueBookings = new Map(weekViews.flatMap((view) => view.bookings).map((booking) => [booking.id, booking]));
        const reservedByPackage = [...uniqueBookings.values()].reduce<Map<string, number>>((counts, booking) => {
          if (activeBooking(booking)) counts.set(booking.packageId, (counts.get(booking.packageId) ?? 0) + 1);
          return counts;
        }, new Map());
        const remotePackages = packageLists.flatMap((items) => items).map((item) => ({ id: item.id, customerId: item.customerId, type: packageTypeFromApi(item.planCode), totalSessions: item.totalSessions, salePrice: item.priceVnd, purchasedAt: item.activatedAt.slice(0, 10), initialMeasures: { height: Number(item.initialMeasurement?.heightCm ?? 0), weight: Number(item.initialMeasurement?.weightKg ?? 0), chest: Number(item.initialMeasurement?.bustCm ?? 0), waist: Number(item.initialMeasurement?.waistCm ?? 0), hip: Number(item.initialMeasurement?.hipCm ?? 0) }, completedSessions: item.completedSessions, reservedSessions: reservedByPackage.get(item.id) ?? 0, status: item.status }));
        const currentPackageByCustomer = new Map(remotePackages.filter((item) => ['ACTIVE', 'PAUSED', 'AWAITING_ASSESSMENT'].includes(item.status)).map((item) => [item.customerId, item.id]));
        setPackages(remotePackages);
        setPayments(packageLists.flatMap((items) => items).flatMap((item) => item.payment?.status === 'PAID' ? [{ id: item.payment.id, customerId: item.customerId, packageId: item.id, amount: item.payment.amountVnd, method: item.payment.paymentMethod === 'BANK_TRANSFER' ? 'TRANSFER' as const : 'CASH' as const, createdAt: item.payment.paidAt, confirmedBy: 'Hệ thống' }] : []));
        setCustomers(remoteCustomers.map((customer, index) => ({ id: customer.id, code: `WG${String(index + 1).padStart(3, '0')}`, name: customer.fullName, phone: customer.phone, birthDate: customer.dateOfBirth ?? '', goal: packageLists[index]?.[0]?.goal?.note ?? 'Chưa cập nhật', health: customer.healthProfile?.healthNote ?? 'Không có lưu ý', joinedAt: customer.createdAt.slice(0, 10), status: customer.status === 'ACTIVE' ? 'ACTIVE' : 'LOCKED', currentPackageId: currentPackageByCustomer.get(customer.id) ?? remotePackages.find((item) => item.customerId === customer.id)?.id ?? '' })));
        setCoaches(remoteCoaches.map((coach, index) => ({ id: coach.id, code: `PT${String(index + 1).padStart(3, '0')}`, name: coach.fullName, phone: coach.phone, employment: coach.employmentType, status: coach.status === 'ACTIVE' ? 'ACTIVE' : 'LOCKED', maxSlotsPerDay: coach.employmentType === 'FULL_TIME' ? 8 : 5 })));
        setAssessments(remoteAssessments.map(assessmentFromApi));
        setCoachChangeRequests(remoteCoachChangeRequests);
        setBookingDemands(remoteBookingDemands);
        setDemandScheduleWeekId(planningWeek?.id ?? '');
        const openingHours = normalizeOpeningHours(remoteSettings.openingStart, remoteSettings.openingEnd);
        setSettings({
          gymName: remoteSettings.gymName,
          phone: remoteSettings.phone ?? '',
          address: remoteSettings.address ?? '',
          openHour: openingHours.openHour,
          closeHour: openingHours.closeHour,
          lateBookingMinutes: remoteSettings.bookingLockMinutes,
          cancellationHours: remoteSettings.bookingLockMinutes / 60,
          noShowDeductsSession: remoteSettings.noShowDeductsSession,
          publishAnytime: remoteSettings.publishAnytime ?? false,
          publishDayOffset: remoteSettings.publishDayOffset ?? -1,
          publishStartTime: remoteSettings.publishStartTime?.slice(0, 5) ?? null,
          publishEndTime: remoteSettings.publishEndTime?.slice(0, 5) ?? null,
          packageTransferFeeVnd: remoteSettings.packageTransferFeeVnd ?? 0,
        });
        setAuditLogs(remoteAuditLogs.map(auditLogFromApi));
        setNotifications(remoteNotifications);
        setScheduleWeekViews(weekViews);
        setScheduleRequests(coachRanges.flatMap(({ coach, ranges }) => ranges.filter((range) => range.type === 'AVAILABLE').flatMap((range) => {
          const start = new Date(range.startsAt);
          const end = new Date(range.endsAt);
          const requests: CoachScheduleRequest[] = [];
          for (let cursor = start.getTime(); cursor < end.getTime(); cursor += 60 * 60 * 1000) {
            const part = businessParts(new Date(cursor).toISOString());
            requests.push({ id: `${range.id}-${part.time}`, coachId: coach.id, date: part.date, startTime: part.time, submittedAt: businessParts(range.startsAt).date, status: 'APPROVED' });
          }
          return requests;
        })));
        if (planningWeek && operations) {
          setActiveScheduleWeekId(planningWeek.id);
          applyOperations(operations);
        }
      } catch (error) {
        if (disposed) return;
        const message = apiErrorMessage(error);
        setLoadError(message);
        toast.error(message);
      } finally {
        if (!disposed) setLoading(false);
      }
    })();
    return () => { disposed = true; };
  }, [loadNonce]);

  const refreshAuditLogs = async () => {
    if (!activeBranchId) return;
    const remoteAuditLogs = await backend.auditLogs(activeBranchId);
    setAuditLogs(remoteAuditLogs.map(auditLogFromApi));
  };
  const refreshNotifications = async () => {
    setNotifications(await backend.notifications());
  };
  const markNotificationRead = async (id: string) => {
    const updated = await backend.markNotificationRead(id);
    setNotifications((items) => items.map((item) => item.id === id ? updated : item));
  };
  const updateOperationSettings = async (input: { openingStart: string; openingEnd: string; publishAnytime: boolean; publishDayOffset: number | null; publishStartTime: string | null; publishEndTime: string | null; packageTransferFeeVnd?: number }) => {
    if (!activeBranchId) {
      toast.error('Chưa tìm thấy chi nhánh đang vận hành');
      return false;
    }
    try {
      const updated = await backend.updateOperationSettings(activeBranchId, input);
      const openingHours = normalizeOpeningHours(updated.openingStart, updated.openingEnd);
      setSettings((current) => ({
        ...current,
        openHour: openingHours.openHour,
        closeHour: openingHours.closeHour,
        publishAnytime: updated.publishAnytime ?? input.publishAnytime,
        publishDayOffset: updated.publishDayOffset ?? input.publishDayOffset,
        publishStartTime: updated.publishStartTime?.slice(0, 5) ?? input.publishStartTime,
        publishEndTime: updated.publishEndTime?.slice(0, 5) ?? input.publishEndTime,
        packageTransferFeeVnd: updated.packageTransferFeeVnd ?? input.packageTransferFeeVnd ?? current.packageTransferFeeVnd,
      }));
      toast.success('Đã cập nhật cấu hình và đồng bộ giờ vận hành');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };
  const updatePackageTransferFee = async (packageTransferFeeVnd: number) => {
    if (!activeBranchId) {
      toast.error('Chưa chọn được chi nhánh để lưu phí pass gói.');
      return false;
    }
    try {
      const updated = await backend.updatePackageTransferFee(activeBranchId, packageTransferFeeVnd);
      setSettings((current) => ({
        ...current,
        packageTransferFeeVnd: updated.packageTransferFeeVnd,
      }));
      toast.success('Đã lưu phí pass gói');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };
  const log = (_action: string, _target: string, _detail: string) => {
    void refreshAuditLogs().catch(() => undefined);
  };
  const bookingCanTrain = (booking: Booking) => {
    const item = packages.find((entry) => entry.id === booking.packageId && entry.customerId === booking.customerId);
    return Boolean(item && item.type === booking.packageType && canUsePackage(item));
  };

  const addCustomer = async (input: CreateCustomerInput) => {
    if (customers.some((item) => item.phone.replace(/\s/g, '') === input.phone.replace(/\s/g, ''))) {
      toast.error('Số điện thoại đã thuộc một khách hàng');
      return false;
    }
    let createdCustomer: { id: string; phone: string; fullName: string; status: string; createdAt: string } | null = null;
    try {
      const [branches, plans] = await Promise.all([backend.branches(), backend.packagePlans() as Promise<Array<{ id: string; code: string; priceVnd: number }>>]);
      const branch = branches.find((item) => item.status === 'ACTIVE') ?? branches[0];
      const planCode = input.packageType === 'GROUP_1_5' ? 'GROUP_1_TO_5' : input.packageType === 'SEMI_PRIVATE_1_2' ? 'SMALL_GROUP_1_TO_2' : 'PERSONAL_1_TO_1';
      const plan = plans.find((item) => item.code === planCode);
      if (!branch || !plan) throw new Error('Chưa tìm thấy chi nhánh hoặc gói tập đang hoạt động trên Backend.');
      const customer = await backend.createCustomer({ branchId: branch.id, phone: input.phone, fullName: input.name, dateOfBirth: input.birthDate, healthNote: input.health });
      createdCustomer = customer;
      const paymentMethod = input.paymentMethod === 'TRANSFER' ? 'BANK_TRANSFER' : 'CASH';
      const initialMeasurement = { heightCm: input.initialMeasures.height, weightKg: input.initialMeasures.weight, bodyFatPercentage: null, muscleMassKg: null, visceralFatLevel: null, bustCm: input.initialMeasures.chest, waistCm: input.initialMeasures.waist, abdomenCm: null, hipCm: input.initialMeasures.hip, thighCm: null, armCm: null };
      const createdPackage = await backend.createCustomerPackage(customer.id, `web-create-${customer.id}`, { packagePlanId: plan.id, amountVnd: plan.priceVnd, paymentMethod, initialMeasurement, goal: { note: input.goal } });
      setCustomers((items) => [...items, { id: customer.id, code: `WG${String(items.length + 1).padStart(3, '0')}`, status: 'ACTIVE', currentPackageId: createdPackage.id, name: input.name, phone: customer.phone, birthDate: input.birthDate, goal: input.goal, health: input.health, joinedAt: input.joinedAt }]);
      setPackages((items) => [...items, { id: createdPackage.id, customerId: customer.id, type: input.packageType, totalSessions: createdPackage.totalSessions, salePrice: createdPackage.priceVnd, purchasedAt: input.joinedAt, initialMeasures: input.initialMeasures, completedSessions: createdPackage.completedSessions, reservedSessions: 0, status: 'ACTIVE' }]);
      if (createdPackage.payment?.status === 'PAID') {
        setPayments((items) => [...items, {
          id: createdPackage.payment!.id,
          customerId: customer.id,
          packageId: createdPackage.id,
          amount: createdPackage.payment!.amountVnd,
          method: createdPackage.payment!.paymentMethod === 'BANK_TRANSFER' ? 'TRANSFER' : 'CASH',
          createdAt: createdPackage.payment!.paidAt,
          confirmedBy: 'Hệ thống',
        }]);
      }
      log('Tạo tài khoản và kích hoạt gói', input.name, `${packageMeta[input.packageType].name} · đã thu đủ ${createdPackage.priceVnd.toLocaleString('vi-VN')}đ · ${input.paymentMethod}.`);
      toast.success('Đã tạo khách, thu đủ và kích hoạt gói trên Backend');
      return true;
    } catch (error) {
      if (createdCustomer) {
        setCustomers((items) => items.some((item) => item.id === createdCustomer!.id) ? items : [...items, {
          id: createdCustomer!.id,
          code: `WG${String(items.length + 1).padStart(3, '0')}`,
          status: 'ACTIVE',
          currentPackageId: '',
          name: createdCustomer!.fullName,
          phone: createdCustomer!.phone,
          birthDate: input.birthDate,
          goal: input.goal,
          health: input.health,
          joinedAt: input.joinedAt,
        }]);
        toast.error(`Đã tạo hồ sơ ${createdCustomer.fullName}, nhưng chưa kích hoạt được gói. Mở chi tiết khách để thử lại bước thu tiền.`);
        return false;
      }
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const purchaseNextPackage = async (customerId: string, input: PurchaseNextPackageInput) => {
    const customer = customers.find((item) => item.id === customerId);
    const currentPackage = packages.find((item) => item.id === customer?.currentPackageId);
    if (!customer) {
      toast.error('Không tìm thấy hồ sơ khách');
      return false;
    }
    if (currentPackage && currentPackage.status !== 'COMPLETED') {
      toast.error(currentPackage.status === 'AWAITING_ASSESSMENT' ? 'Cần duyệt đánh giá cuối gói trước khi mua gói tiếp theo' : 'Gói hiện tại chưa hoàn tất');
      return false;
    }
    const blockingBookings = currentPackage
      ? bookings.filter((booking) => booking.packageId === currentPackage.id && activeBooking(booking))
      : [];
    if (blockingBookings.length) {
      toast.error('Cần xử lý toàn bộ booking còn mở của gói cũ');
      return false;
    }
    try {
      const plans = await backend.packagePlans() as Array<{ id: string; code: string; priceVnd: number }>;
      const planCode = input.packageType === 'GROUP_1_5' ? 'GROUP_1_TO_5' : input.packageType === 'SEMI_PRIVATE_1_2' ? 'SMALL_GROUP_1_TO_2' : 'PERSONAL_1_TO_1';
      const plan = plans.find((item) => item.code === planCode);
      if (!plan) throw new Error('Không tìm thấy gói tập trên Backend.');
      const paymentMethod = input.paymentMethod === 'TRANSFER' ? 'BANK_TRANSFER' : 'CASH';
      const createdPackage = await backend.createCustomerPackage(customerId, `web-renew-${customerId}-${input.purchasedAt}-${input.packageType}`, {
        packagePlanId: plan.id,
        amountVnd: plan.priceVnd,
        paymentMethod,
        initialMeasurement: {
          heightCm: input.initialMeasures.height,
          weightKg: input.initialMeasures.weight,
          bodyFatPercentage: null,
          muscleMassKg: null,
          visceralFatLevel: null,
          bustCm: input.initialMeasures.chest,
          waistCm: input.initialMeasures.waist,
          abdomenCm: null,
          hipCm: input.initialMeasures.hip,
          thighCm: null,
          armCm: null,
        },
        goal: { note: customer.goal },
      });
      setPackages((items) => [...items, {
        id: createdPackage.id,
        customerId,
        type: input.packageType,
        totalSessions: createdPackage.totalSessions,
        salePrice: createdPackage.priceVnd,
        purchasedAt: input.purchasedAt,
        initialMeasures: input.initialMeasures,
        completedSessions: createdPackage.completedSessions,
        reservedSessions: 0,
        status: 'ACTIVE',
      }]);
      setCustomers((items) => items.map((item) => item.id === customerId ? { ...item, currentPackageId: createdPackage.id, status: 'ACTIVE' } : item));
      if (createdPackage.payment?.status === 'PAID') {
        setPayments((items) => [...items, {
          id: createdPackage.payment!.id,
          customerId,
          packageId: createdPackage.id,
          amount: createdPackage.payment!.amountVnd,
          method: createdPackage.payment!.paymentMethod === 'BANK_TRANSFER' ? 'TRANSFER' : 'CASH',
          createdAt: createdPackage.payment!.paidAt,
          confirmedBy: 'Hệ thống',
        }]);
      }
      log(currentPackage ? 'Kích hoạt gói tiếp theo' : 'Kích hoạt gói đầu tiên', customer.name, `${packageMeta[input.packageType].name} · đã thu đủ ${createdPackage.priceVnd.toLocaleString('vi-VN')}đ · tạo chu kỳ ${createdPackage.totalSessions} buổi mới.`);
      toast.success(currentPackage ? 'Đã kích hoạt gói tiếp theo trên Backend' : 'Đã thu đủ và kích hoạt gói đầu tiên');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const addCoach = async (input: CreateCoachInput) => {
    if (!activeBranchId) {
      toast.error('Chưa xác định được chi nhánh đang hoạt động');
      return false;
    }
    if (coaches.some((item) => item.phone.replace(/\s/g, '') === input.phone.replace(/\s/g, ''))) {
      toast.error('Số điện thoại đã thuộc một PT');
      return false;
    }
    try {
      const coach = await backend.createCoach({
        branchId: activeBranchId,
        phone: input.phone,
        fullName: input.name,
        employmentType: input.employment,
      });
      const createdCoach: Coach = {
        id: coach.id,
        code: '',
        name: coach.fullName,
        phone: coach.phone,
        employment: coach.employmentType,
        status: (coach.status === 'ACTIVE' ? 'ACTIVE' : 'LOCKED') as Coach['status'],
        maxSlotsPerDay: coach.employmentType === 'FULL_TIME' ? 8 : 5,
      };
      setCoaches((items) => [...items, { ...createdCoach, code: `PT${String(items.length + 1).padStart(3, '0')}` }].sort((left, right) => left.name.localeCompare(right.name, 'vi')));
      log('Tạo tài khoản PT', coach.fullName, `${coach.employmentType === 'FULL_TIME' ? 'Full-time' : 'Part-time'} · ${coach.phone}.`);
      toast.success('Đã tạo tài khoản PT trên Backend');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const updateCoach = async (id: string, input: UpdateCoachInput) => {
    const currentCoach = coaches.find((item) => item.id === id);
    if (!currentCoach) {
      toast.error('Không tìm thấy hồ sơ PT');
      return false;
    }
    try {
      const coach = await backend.updateCoach(id, {
        fullName: input.name,
        employmentType: input.employment,
        status: input.status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE',
      });
      setCoaches((items) => items.map((item) => item.id === id ? {
        ...item,
        name: coach.fullName,
        employment: coach.employmentType,
        status: (coach.status === 'ACTIVE' ? 'ACTIVE' : 'LOCKED') as Coach['status'],
        maxSlotsPerDay: coach.employmentType === 'FULL_TIME' ? 8 : 5,
      } : item).sort((left, right) => left.name.localeCompare(right.name, 'vi')));
      log(
        input.status === 'ACTIVE' ? 'Cập nhật hồ sơ PT' : 'Khóa tài khoản PT',
        coach.fullName,
        `${coach.employmentType === 'FULL_TIME' ? 'Full-time' : 'Part-time'} · ${input.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã khóa'}.`,
      );
      toast.success('Đã cập nhật hồ sơ PT trên Backend');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const setCustomerStatus = async (id: string, status: Customer['status']) => {
    const customer = customers.find((item) => item.id === id);
    if (!customer) return;
    try {
      const remoteStatus = status === 'ACTIVE' ? 'ACTIVE' : 'INACTIVE';
      await backend.updateCustomerStatus(id, remoteStatus, status === 'ACTIVE' ? 'Admin mở lại tài khoản khách hàng' : 'Admin khóa tài khoản khách hàng');
      setCustomers((items) => items.map((item) => item.id === id ? { ...item, status } : item));
      log('Cập nhật tài khoản', customer.name, `Trạng thái mới: ${status}.`);
      toast.success('Đã cập nhật trạng thái khách hàng trên Backend');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  const setPackageStatus = async (id: string, status: CustomerPackage['status']) => {
    const item = packages.find((entry) => entry.id === id);
    if (!item) return;
    if (!['ACTIVE', 'PAUSED'].includes(status)) {
      toast.error('Màn này chỉ hỗ trợ bảo lưu hoặc kích hoạt lại gói');
      return;
    }
    const remoteStatus: 'ACTIVE' | 'PAUSED' =
      status === 'PAUSED' ? 'PAUSED' : 'ACTIVE';
    if (status === 'PAUSED' && bookings.some((booking) => booking.packageId === id && activeBooking(booking))) {
      toast.error('Cần xử lý booking tương lai trước khi bảo lưu');
      return;
    }
    try {
      await backend.updateCustomerPackageStatus(
        id,
        remoteStatus,
        status === 'PAUSED' ? 'Admin bảo lưu gói theo yêu cầu khách hàng' : 'Admin kích hoạt lại gói theo yêu cầu khách hàng',
      );
      setPackages((items) => items.map((entry) => entry.id === id ? { ...entry, status, pausedAt: status === 'PAUSED' ? new Date().toISOString() : undefined } : entry));
      log('Cập nhật gói', id, `Trạng thái mới: ${status}.`);
      toast.success('Đã cập nhật trạng thái gói trên Backend');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  const reviewCoachChangeRequest = async (
    id: string,
    decision: 'APPROVED' | 'REJECTED',
    reason: string,
  ) => {
    if (!reason.trim()) {
      toast.error('Vui lòng nhập lý do xử lý');
      return false;
    }
    try {
      const reviewed = await backend.reviewCoachChangeRequest(
        id,
        decision,
        reason.trim(),
      );
      setCoachChangeRequests((items) => items.map((item) =>
        item.id === id ? reviewed : item));
      if (
        decision === 'APPROVED'
        && reviewed.type === 'EMPLOYMENT_TYPE'
        && reviewed.targetEmploymentType
      ) {
        setCoaches((items) => items.map((coach) =>
          coach.id === reviewed.coachId
            ? { ...coach, employment: reviewed.targetEmploymentType! }
            : coach));
      }
      log(
        decision === 'APPROVED' ? 'Duyệt yêu cầu PT' : 'Từ chối yêu cầu PT',
        reviewed.coachName,
        `${reviewed.type} · ${reason.trim()}`,
      );
      toast.success(decision === 'APPROVED'
        ? 'Đã duyệt và áp dụng trên Backend'
        : 'Đã từ chối yêu cầu');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const assignCoach = async (date: string, startTime: string, coachId: string, packageType: PackageType) => {
    const coach = coaches.find((item) => item.id === coachId);
    const available = coach ? isCoachAvailable(coach, scheduleRequests, date, startTime) : false;
    const conflict = assignments.some((item) => item.date === date && item.startTime === startTime && item.coachId === coachId);
    const dailyLoad = assignments.filter((item) => item.date === date && item.coachId === coachId).length;
    if (!coach || !available || conflict || dailyLoad >= coach.maxSlotsPerDay) {
      if (!coach) toast.error('Không tìm thấy hồ sơ PT');
      else if (conflict) toast.error('PT đã được phân trong khung giờ này');
      else if (dailyLoad >= coach.maxSlotsPerDay) toast.error('PT đã đạt số lớp tối đa trong ngày');
      else toast.error(coach.employment === 'FULL_TIME' ? 'Tài khoản PT Full-time đang bị khóa' : 'Ca Part-time này chưa được Admin duyệt');
      return false;
    }
    const matchingBookings = bookings.filter((booking) => booking.date === date && booking.startTime === startTime && booking.packageType === packageType && booking.status === 'REGISTERED');
    const blockedBookings = matchingBookings.filter((booking) => !bookingCanTrain(booking));
    if (blockedBookings.length) {
      toast.error(`${blockedBookings.length} booking có gói đang bị tạm dừng hoặc đã đóng`);
      return false;
    }
    if (!activeScheduleWeekId) {
      toast.error('Chưa tìm thấy tuần vận hành trên Backend');
      return false;
    }
    try {
      let operations = await backend.scheduleOperations(activeScheduleWeekId);
      const planCode = planCodeFromPackageType(packageType);
      let sessions = operations.sessions.filter((item) => businessParts(item.startsAt).date === date && businessParts(item.startsAt).time === startTime && item.planCode === planCode && item.capacity === packageMeta[packageType].capacity);
      if (!sessions.length) {
        const classCount = Math.ceil(matchingBookings.length / packageMeta[packageType].capacity);
        sessions = await backend.createClassSessions(activeScheduleWeekId, { startsAt: slotInstant(date, startTime), planCode, planCapacity: packageMeta[packageType].capacity, classCount });
      }
      const target = sessions.find((item) => !item.coachId);
      if (!target) {
        toast.error('Nhóm này đã được phân đủ PT');
        return false;
      }
      await backend.assignClassCoach(target.id, coachId);
      operations = await backend.scheduleOperations(activeScheduleWeekId);
      applyOperations(operations);
      log('Phân PT', `${date} · ${startTime}`, `${coach.name} phụ trách ${packageMeta[packageType].name}.`);
      toast.success('Đã phân PT trên Backend');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const removeAssignment = async (id: string) => {
    const assignment = assignments.find((item) => item.id === id);
    if (!assignment) return;
    if (assignment.status !== 'SCHEDULED') {
      toast.error('Chỉ được gỡ lớp chưa bắt đầu');
      return;
    }
    if (!activeScheduleWeekId) {
      toast.error('Chưa tìm thấy tuần vận hành trên Backend');
      return;
    }
    try {
      await backend.unassignClassCoach(id);
      applyOperations(await backend.scheduleOperations(activeScheduleWeekId));
      log('Gỡ phân công PT', `${assignment.date} · ${assignment.startTime}`, 'Lớp quay về trạng thái chờ chọn PT.');
      toast.success('Đã gỡ PT trên Backend');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  const reassignClassCoach = async (classSessionId: string, coachId: string, scheduleWeekId?: string) => {
    const coach = coaches.find((item) => item.id === coachId);
    if (!coach) {
      toast.error('Không tìm thấy PT thay thế');
      return false;
    }
    const refreshWeekId = scheduleWeekId ?? activeScheduleWeekId;
    if (!refreshWeekId || !activeBranchId) {
      toast.error('Chưa tìm thấy tuần vận hành trên Backend');
      return false;
    }
    try {
      await backend.assignClassCoach(classSessionId, coachId);
      const [operations, requests] = await Promise.all([
        backend.scheduleOperations(refreshWeekId),
        backend.coachChangeRequests(activeBranchId),
      ]);
      if (refreshWeekId === activeScheduleWeekId) {
        applyOperations(operations);
      }
      const nextView = scheduleWeekViewFromApi(operations);
      setScheduleWeekViews((items) => items.map((item) =>
        item.id === refreshWeekId ? nextView : item));
      setCoachChangeRequests(requests);
      log('Đổi PT xử lý nghỉ đột xuất', coach.name, `Lớp ${classSessionId.slice(0, 8)} đã chuyển sang PT thay thế.`);
      toast.success('Đã đổi PT thay thế');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const publishSchedule = async () => {
    const blockedBookings = bookings.filter((booking) => activeBooking(booking) && !bookingCanTrain(booking));
    if (blockedBookings.length) {
      toast.error(`Chưa thể công bố: ${blockedBookings.length} booking có gói không hoạt động`);
      return false;
    }
    if (!activeScheduleWeekId) {
      toast.error('Chưa tìm thấy tuần vận hành trên Backend');
      return false;
    }
    try {
      await backend.publishSchedule(activeScheduleWeekId, `web-publish-${activeScheduleWeekId}`);
      applyOperations(await backend.scheduleOperations(activeScheduleWeekId));
      log('Công bố lịch tuần', activeScheduleWeekId, `${bookings.filter(activeBooking).length} booking đã được kiểm tra và công bố.`);
      toast.success('Đã công bố lịch và tự xếp khách trên Backend');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const reopenClassSession = async (id: string, reason: string) => {
    const owningWeek = scheduleWeekViews.find((view) =>
      view.assignments.some((item) => item.id === id));
    const session = owningWeek?.assignments.find((item) => item.id === id)
      ?? assignments.find((item) => item.id === id);
    if (!session || session.status !== 'CLOSED') {
      toast.error('Chỉ lớp đã chốt mới được mở lại');
      return false;
    }
    if (!reason.trim()) {
      toast.error('Lý do mở lại là bắt buộc');
      return false;
    }
    if ((session.reopenCount ?? 0) >= 1) {
      toast.error('Lớp đã dùng quyền mở lại một lần; cần xử lý cấp cao hơn');
      return false;
    }
    const scheduleWeekId = owningWeek?.id ?? activeScheduleWeekId;
    if (!scheduleWeekId) {
      toast.error('Chưa tìm thấy tuần vận hành trên Backend');
      return false;
    }
    try {
      await backend.reopenClass(id, reason.trim());
      const refreshed = await backend.scheduleOperations(scheduleWeekId);
      if (scheduleWeekId === activeScheduleWeekId) {
        applyOperations(refreshed);
      } else {
        const nextView = scheduleWeekViewFromApi(refreshed);
        setScheduleWeekViews((items) => items.map((item) =>
          item.id === scheduleWeekId ? nextView : item));
      }
      log('Mở lại lớp', id, `Admin hoàn tác số buổi để PT sửa điểm danh · ${reason.trim()}`);
      toast.success('Đã mở lại lớp và hoàn tác tiến độ trên Backend');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const createSupplementalClass = async (
    scheduleWeekId: string,
    input: { date: string; startTime: string; coachId: string; packageType: PackageType; reason: string },
  ) => {
    if (!input.reason.trim()) {
      toast.error('Lý do mở lớp bổ sung là bắt buộc');
      return null;
    }
    try {
      const startsAt = slotInstant(input.date, input.startTime);
      const session = await backend.createSupplementalClass(scheduleWeekId, `web-supp-${scheduleWeekId}-${input.date}-${input.startTime}-${input.coachId.slice(0, 8)}`, {
        startsAt,
        planCode: planCodeFromPackageType(input.packageType),
        planCapacity: packageMeta[input.packageType].capacity,
        coachId: input.coachId,
        reason: input.reason.trim(),
      });
      const refreshed = await backend.scheduleOperations(scheduleWeekId);
      if (scheduleWeekId === activeScheduleWeekId) {
        applyOperations(refreshed);
      }
      const nextView = scheduleWeekViewFromApi(refreshed);
      setScheduleWeekViews((items) => items.map((item) =>
        item.id === scheduleWeekId ? nextView : item));
      log('Mở lớp bổ sung', session.id, `${input.date} · ${input.startTime} · ${packageMeta[input.packageType].shortName}`);
      toast.success('Đã mở lớp bổ sung và thông báo cho PT');
      return session.id;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return null;
    }
  };

  const approveAssessment = async (id: string) => {
    const assessment = assessments.find((item) => item.id === id);
    const assessedPackage = packages.find((item) => item.id === assessment?.packageId);
    if (!assessment?.after || assessment.status !== 'SUBMITTED') return false;
    try {
      const reviewed = await backend.reviewFinalAssessment(assessment.packageId, 'APPROVE');
      setAssessments((items) => items.map((item) => item.id === id ? { ...item, status: 'APPROVED', approvedAt: reviewed.reviewedAt ?? undefined } : item));
      setPackages((items) => items.map((item) => item.id === assessment.packageId ? { ...item, status: 'COMPLETED' } : item));
      log('Duyệt đánh giá cuối gói', id, 'Gói đã chuyển COMPLETED và khách có thể xem kết quả trên mobile.');
      toast.success(assessedPackage
        ? `Đã hoàn thành gói ${assessedPackage.totalSessions} buổi trên Backend`
        : 'Đã hoàn thành gói trên Backend');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const assignAssessmentCoach = async (id: string, coachId: string) => {
    const assessment = assessments.find((item) => item.id === id);
    const assessedPackage = packages.find((item) => item.id === assessment?.packageId);
    const coach = coaches.find((item) => item.id === coachId);
    if (!assessment || !coach || coach.status !== 'ACTIVE') {
      toast.error('Vui lòng chọn PT đang hoạt động');
      return false;
    }
    try {
      const assigned = await backend.assignFinalAssessmentCoach(assessment.packageId, coachId);
      setAssessments((items) => items.map((item) => item.id === id ? {
        ...item,
        id: assigned.id,
        assignedCoachId: assigned.assignedCoachId ?? coachId,
      } : item));
      log('Chỉ định PT đo cuối gói', assessment.packageId, `PT ${coach.name} chịu trách nhiệm nhập số đo sau ${assessedPackage?.totalSessions ?? 'đủ số'} buổi.`);
      toast.success(`Đã giao phiếu cho PT ${coach.name}`);
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  const rejectAssessment = async (id: string, reason: string) => {
    const assessment = assessments.find((item) => item.id === id);
    if (!assessment || assessment.status !== 'SUBMITTED' || !reason.trim()) {
      toast.error('Vui lòng nhập lý do trả lại phiếu');
      return false;
    }
    try {
      await backend.reviewFinalAssessment(assessment.packageId, 'REJECT', reason.trim());
      setAssessments((items) => items.map((item) => item.id === id ? { ...item, status: 'REJECTED', nextStep: reason.trim() } : item));
      log('Trả lại đánh giá cuối gói', id, reason.trim());
      toast.success('Đã trả phiếu về PT chỉnh sửa');
      return true;
    } catch (error) {
      toast.error(apiErrorMessage(error));
      return false;
    }
  };

  useEffect(() => {
    const timer = window.setInterval(() => {
      void refreshNotifications().catch(() => undefined);
    }, 10_000);
    return () => window.clearInterval(timer);
  }, []);

  const unreadNotificationCount = notifications.filter((item) => !item.readAt).length;
  const value = useMemo<AdminStoreValue>(() => ({ customers, packages, coaches, scheduleRequests, coachChangeRequests, bookings, assignments, bookingDemands, assessments, payments, auditLogs, notifications, unreadNotificationCount, settings, scheduleStatus, operationWeek, demandScheduleWeekId, scheduleWeekViews, addCustomer, addCoach, updateCoach, purchaseNextPackage, setCustomerStatus, setPackageStatus, reviewCoachChangeRequest, reassignClassCoach, assignCoach, removeAssignment, reopenClassSession, createSupplementalClass, publishSchedule, assignAssessmentCoach, approveAssessment, rejectAssessment, refreshNotifications, markNotificationRead, updateOperationSettings, updatePackageTransferFee }), [customers, packages, coaches, scheduleRequests, coachChangeRequests, bookings, assignments, bookingDemands, assessments, payments, auditLogs, notifications, unreadNotificationCount, settings, scheduleStatus, operationWeek, demandScheduleWeekId, scheduleWeekViews, activeBranchId]);
  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#faf7f5] p-5">
        <section className="w-full max-w-md rounded-3xl border border-[#eadfd9] bg-white p-8 text-center shadow-[0_20px_60px_rgba(53,34,42,.08)]">
          <span className="mx-auto block size-9 animate-spin rounded-full border-4 border-brand-100 border-t-brand-500" />
          <h1 className="mt-5 text-xl font-extrabold text-[#251c20]">Đang đồng bộ dữ liệu vận hành</h1>
          <p className="mt-2 text-sm leading-6 text-[#81757a]">HP Fitness đang tải dữ liệu thật từ Backend.</p>
        </section>
      </main>
    );
  }

  if (loadError) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#faf7f5] p-5">
        <section className="w-full max-w-md rounded-3xl border border-[#eadfd9] bg-white p-8 text-center shadow-[0_20px_60px_rgba(53,34,42,.08)]">
          <p className="text-[11px] font-extrabold tracking-[.16em] text-brand-500">KHÔNG THỂ ĐỒNG BỘ</p>
          <h1 className="mt-2 text-2xl font-extrabold text-[#251c20]">Dữ liệu chưa sẵn sàng</h1>
          <p className="mt-3 text-sm leading-6 text-[#81757a]">{loadError}</p>
          <button
            className="mt-6 h-11 w-full rounded-xl bg-brand-500 text-sm font-extrabold text-white shadow-[0_10px_24px_rgba(190,30,86,.2)]"
            onClick={() => setLoadNonce((value) => value + 1)}
            type="button"
          >
            Thử đồng bộ lại
          </button>
        </section>
      </main>
    );
  }

  return <AdminStore.Provider value={value}>{children}</AdminStore.Provider>;
}

export function useAdminStore() {
  const value = useContext(AdminStore);
  if (!value) throw new Error('useAdminStore must be used inside AdminStoreProvider');
  return value;
}
