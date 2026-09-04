import type { CustomerPackage, Payment } from '../types/admin';

export function canUsePackage(item: CustomerPackage) {
  return item.status === 'ACTIVE';
}

export function packageUsageSummary(item?: CustomerPackage) {
  const total = Math.max(0, item?.totalSessions ?? 0);
  const completed = Math.max(0, item?.completedSessions ?? 0);
  const reserved = Math.max(0, item?.reservedSessions ?? 0);
  const remaining = Math.max(0, total - completed);
  const available = item && canUsePackage(item) ? Math.max(0, remaining - reserved) : 0;
  const progress = total ? Math.min(100, (completed / total) * 100) : 0;
  return { total, completed, reserved, remaining, available, progress };
}

export function paymentDateNumber(value: string) {
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) return Number(`${iso[1]}${iso[2]}${iso[3]}`);
  const vietnamese = value.match(/^(\d{2})\.(\d{2})\.(\d{4})$/);
  if (vietnamese) return Number(`${vietnamese[3]}${vietnamese[2]}${vietnamese[1]}`);
  return 0;
}

export function formatPaymentDate(value: string) {
  const iso = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return iso ? `${iso[3]}.${iso[2]}.${iso[1]}` : value;
}

export function nextReceiptId(payments: Payment[], createdAt: string) {
  const normalized = formatPaymentDate(createdAt);
  const year = normalized.slice(-4);
  const prefix = `PT-${year}-`;
  const lastNumber = payments.reduce((max, item) => {
    if (!item.id.toUpperCase().startsWith(prefix)) return max;
    const number = Number(item.id.slice(prefix.length));
    return Number.isFinite(number) ? Math.max(max, number) : max;
  }, 0);
  return `${prefix}${String(lastNumber + 1).padStart(4, '0')}`;
}
