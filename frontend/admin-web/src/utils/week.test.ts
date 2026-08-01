import { describe, expect, it } from 'vitest';
import { buildOperationWeek, formatOperationDate, formatOperationWeekRange } from './week';

describe('operation week', () => {
  it('builds seven ordered dates across a month boundary', () => {
    const week = buildOperationWeek('2026-07-27');

    expect(week).toHaveLength(7);
    expect(week[0]).toMatchObject({ date: '2026-07-27', short: 'T2', label: '27.07' });
    expect(week[6]).toMatchObject({ date: '2026-08-02', short: 'CN', label: '02.08' });
    expect(formatOperationWeekRange(week)).toBe('27.07–02.08');
  });

  it('formats an arbitrary backend date without relying on a hard-coded week', () => {
    expect(formatOperationDate('2026-08-05')).toContain('05/08/2026');
  });
});
