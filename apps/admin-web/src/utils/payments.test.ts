import { describe, expect, it } from 'vitest';
import type { CustomerPackage, Payment } from '../types/admin';
import { canUsePackage, formatPaymentDate, nextReceiptId, paymentDateNumber } from './payments';

const packageItem = (status: CustomerPackage['status']): CustomerPackage => ({
  id: 'pkg-1', customerId: 'cus-1', type: 'GROUP_1_5', totalSessions: 12, salePrice: 2_600_000,
  purchasedAt: '29.07.2026', initialMeasures: { weight: 60, chest: 88, waist: 72, hip: 95 }, completedSessions: 0, reservedSessions: 0, status,
});

describe('quyền sử dụng gói đã thanh toán đủ khi tạo', () => {
  it('chỉ cho đặt lịch và tập khi gói ACTIVE', () => {
    expect(canUsePackage(packageItem('ACTIVE'))).toBe(true);
    expect(canUsePackage(packageItem('PAUSED'))).toBe(false);
    expect(canUsePackage(packageItem('AWAITING_ASSESSMENT'))).toBe(false);
    expect(canUsePackage(packageItem('COMPLETED'))).toBe(false);
  });

  it('chuẩn hóa ngày và phát hành mã phiếu tăng tuần tự theo năm', () => {
    const payments: Payment[] = [
      { id: 'PT-2026-0001', customerId: 'cus-1', packageId: 'pkg-1', amount: 1, method: 'CASH', createdAt: '01.05.2026', confirmedBy: 'Admin' },
      { id: 'PT-2026-0008', customerId: 'cus-2', packageId: 'pkg-2', amount: 1, method: 'CASH', createdAt: '24.07.2026', confirmedBy: 'Admin' },
    ];
    expect(nextReceiptId(payments, '2026-07-29')).toBe('PT-2026-0009');
    expect(formatPaymentDate('2026-07-29')).toBe('29.07.2026');
    expect(paymentDateNumber('29.07.2026')).toBe(paymentDateNumber('2026-07-29'));
  });
});
