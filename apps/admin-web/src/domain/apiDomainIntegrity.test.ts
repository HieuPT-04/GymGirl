import { describe, expect, it } from 'vitest';
import type { ApiDomainSnapshot } from '@women-gym/contracts';
import { validateApiDomainSnapshot } from '@women-gym/contracts/validate';

const snapshot: ApiDomainSnapshot = {
  customers: [{
    id: 'customer-1',
    userAccountId: 'account-1',
    branchId: 'branch-1',
    phone: '0900000001',
    fullName: 'Minh Anh',
    dateOfBirth: '1998-04-18',
    status: 'ACTIVE',
    createdAt: '2026-07-01T08:00:00+07:00',
  }],
  packages: [{
    id: 'package-1',
    customerId: 'customer-1',
    packagePlanId: 'plan-1',
    planCode: 'GROUP_1_TO_5',
    planName: 'Gói nhóm 1:5',
    priceVnd: 2_600_000,
    totalSessions: 12,
    completedSessions: 0,
    status: 'ACTIVE',
    initialMeasurement: { heightCm: 163, weightKg: 60, bustCm: 88, waistCm: 72, hipCm: 96 },
    activatedAt: '2026-07-01T08:00:00+07:00',
  }],
  coaches: [{
    id: 'coach-1',
    userAccountId: 'account-2',
    branchId: 'branch-1',
    phone: '0900000002',
    fullName: 'Ngọc Lan',
    employmentType: 'PART_TIME',
    status: 'ACTIVE',
    createdAt: '2026-07-01T08:00:00+07:00',
  }],
  coachAvailabilities: [{
    id: 'availability-1',
    coachId: 'coach-1',
    startsAt: '2026-07-29T18:00:00+07:00',
    endsAt: '2026-07-29T19:00:00+07:00',
  }],
  coachChangeRequests: [],
  scheduleWeeks: [{
    id: 'week-1',
    branchId: 'branch-1',
    weekStart: '2026-07-27',
    weekEnd: '2026-08-02',
    status: 'PUBLISHED',
  }],
  bookings: [{
    id: 'booking-1',
    scheduleWeekId: 'week-1',
    customerId: 'customer-1',
    customerPackageId: 'package-1',
    branchId: 'branch-1',
    classSessionId: 'session-1',
    planCode: 'GROUP_1_TO_5',
    planCapacity: 5,
    startsAt: '2026-07-29T18:00:00+07:00',
    endsAt: '2026-07-29T19:00:00+07:00',
    status: 'ASSIGNED',
  }],
  classSessions: [{
    id: 'session-1',
    scheduleWeekId: 'week-1',
    branchId: 'branch-1',
    coachId: 'coach-1',
    planCode: 'GROUP_1_TO_5',
    capacity: 5,
    startsAt: '2026-07-29T18:00:00+07:00',
    endsAt: '2026-07-29T19:00:00+07:00',
    status: 'PUBLISHED',
    assignedBookingCount: 1,
  }],
  assessments: [],
  payments: [{
    id: 'payment-1',
    customerId: 'customer-1',
    customerPackageId: 'package-1',
    amountVnd: 2_600_000,
    paymentMethod: 'BANK_TRANSFER',
    status: 'PAID',
    paidAt: '2026-07-01T08:00:00+07:00',
    confirmedBy: 'admin-1',
  }],
  auditLogs: [],
};

describe('API domain integrity', () => {
  it('accepts a complete Backend-aligned snapshot', () => {
    expect(validateApiDomainSnapshot(snapshot)).toEqual([]);
  });

  it('rejects partial payment and hourly availability for Full-time PT', () => {
    const invalid: ApiDomainSnapshot = {
      ...snapshot,
      coaches: [{ ...snapshot.coaches[0], employmentType: 'FULL_TIME' }],
      payments: [{ ...snapshot.payments[0], amountVnd: 1_000_000 }],
    };

    expect(validateApiDomainSnapshot(invalid)).toEqual(expect.arrayContaining([
      expect.stringContaining('Full-time'),
      expect.stringContaining('chưa thu đủ'),
    ]));
  });
});
