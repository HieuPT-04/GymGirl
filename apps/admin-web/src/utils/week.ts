export type OperationDay = {
  date: string;
  short: string;
  label: string;
  name: string;
};

const dayLabels = [
  { short: 'T2', name: 'Thứ Hai' },
  { short: 'T3', name: 'Thứ Ba' },
  { short: 'T4', name: 'Thứ Tư' },
  { short: 'T5', name: 'Thứ Năm' },
  { short: 'T6', name: 'Thứ Sáu' },
  { short: 'T7', name: 'Thứ Bảy' },
  { short: 'CN', name: 'Chủ Nhật' },
] as const;

export const buildOperationWeek = (weekStart: string): OperationDay[] => {
  const [year, month, day] = weekStart.split('-').map(Number);
  if (!year || !month || !day) return [];

  return dayLabels.map((label, index) => {
    const value = new Date(Date.UTC(year, month - 1, day + index));
    const date = value.toISOString().slice(0, 10);
    return {
      ...label,
      date,
      label: `${date.slice(8, 10)}.${date.slice(5, 7)}`,
    };
  });
};

export const formatOperationDate = (date: string) => {
  if (!date) return 'Chưa chọn ngày';
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(`${date}T12:00:00+07:00`));
};

export const formatOperationWeekRange = (week: OperationDay[]) =>
  week.length ? `${week[0].label}–${week[week.length - 1].label}` : 'Chưa có tuần';

export const currentBusinessDate = () => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
};
