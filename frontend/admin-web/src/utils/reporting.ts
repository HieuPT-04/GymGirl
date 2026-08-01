import type { Payment } from '../types/admin';

export type MonthPeriod = { key: string; month: number; year: number; label: string; shortLabel: string };

export const monthKeyFromDate = (value: string) => {
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return `${iso[1]}-${iso[2]}`;
  const vietnamese = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (vietnamese) return `${vietnamese[3]}-${vietnamese[2]}`;
  return '';
};

export const getMonthPeriods = (anchorKey: string, count = 6): MonthPeriod[] => {
  const [year, month] = anchorKey.split('-').map(Number);
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(year, month - count + index, 1));
    const itemMonth = date.getUTCMonth() + 1;
    const itemYear = date.getUTCFullYear();
    return {
      key: `${itemYear}-${String(itemMonth).padStart(2, '0')}`,
      month: itemMonth,
      year: itemYear,
      label: `Tháng ${String(itemMonth).padStart(2, '0')}/${itemYear}`,
      shortLabel: `T${itemMonth}`,
    };
  });
};

export const paymentsInMonth = (payments: Payment[], monthKey: string) => payments.filter((item) => monthKeyFromDate(item.createdAt) === monthKey);

export const revenueOf = (payments: Payment[]) => payments.reduce((sum, item) => sum + item.amount, 0);

export const growthRate = (current: number, previous: number) => previous > 0 ? ((current - previous) / previous) * 100 : null;
