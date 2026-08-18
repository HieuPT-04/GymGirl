import { describe, expect, it } from 'vitest';
import type { Payment } from '../types/admin';
import { getMonthPeriods, growthRate, monthKeyFromDate, paymentsInMonth, revenueOf } from './reporting';

const payments: Payment[] = [
  { id: 'pay-1', customerId: 'cus-1', packageId: 'pkg-1', amount: 2_600_000, method: 'TRANSFER', createdAt: '10.06.2026', confirmedBy: 'Admin' },
  { id: 'pay-2', customerId: 'cus-2', packageId: 'pkg-2', amount: 3_600_000, method: 'CASH', createdAt: '12.06.2026', confirmedBy: 'Admin' },
  { id: 'pay-3', customerId: 'cus-3', packageId: 'pkg-3', amount: 5_600_000, method: 'CASH', createdAt: '20.07.2026', confirmedBy: 'Admin' },
];

describe('thống kê doanh thu theo tháng', () => {
  it('chuẩn hóa ngày Việt Nam và ISO về cùng mã tháng', () => {
    expect(monthKeyFromDate('20.07.2026')).toBe('2026-07');
    expect(monthKeyFromDate('2026-07-29')).toBe('2026-07');
  });

  it('lọc và cộng đúng doanh thu tháng', () => {
    const june = paymentsInMonth(payments, '2026-06');
    expect(june).toHaveLength(2);
    expect(revenueOf(june)).toBe(6_200_000);
  });

  it('tính tăng trưởng và tạo đủ chuỗi sáu tháng', () => {
    expect(growthRate(7_750_000, 6_200_000)).toBe(25);
    expect(growthRate(5_000_000, 0)).toBeNull();
    expect(getMonthPeriods('2026-07', 6).map((item) => item.key)).toEqual(['2026-02', '2026-03', '2026-04', '2026-05', '2026-06', '2026-07']);
  });
});
