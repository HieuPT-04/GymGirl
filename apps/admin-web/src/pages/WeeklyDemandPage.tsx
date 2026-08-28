import { AlertTriangle, ArrowRight, CalendarClock, CheckCircle2, Eye, EyeOff, SlidersHorizontal, UserRoundCheck, Users } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import { buildTimeSlots, packageMeta, type PackageType } from '../types/admin';
import { formatOperationWeekRange } from '../utils/week';

const packageTypes = Object.keys(packageMeta) as PackageType[];
type DemandStatus = 'ALL' | 'MISSING' | 'READY';

const endTime = (startTime: string) => `${String(Number(startTime.slice(0, 2)) + 1).padStart(2, '0')}:00`;
const businessParts = (value: string) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value));
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((item) => item.type === type)?.value ?? '';
  return {
    date: `${pick('year')}-${pick('month')}-${pick('day')}`,
    time: `${pick('hour')}:${pick('minute')}`,
  };
};
const packageTypeFromPlanCode = (code: string): PackageType =>
  code === 'GROUP_1_TO_5'
    ? 'GROUP_1_5'
    : code === 'SMALL_GROUP_1_TO_2'
      ? 'SEMI_PRIVATE_1_2'
      : 'PRIVATE_1_1';

export function WeeklyDemandPage() {
  const { bookingDemands, assignments, operationWeek, settings, demandScheduleWeekId, scheduleWeekViews } = useAdminStore();
  const [selectedDate, setSelectedDate] = useState(operationWeek[0]?.date ?? '');
  const [statusFilter, setStatusFilter] = useState<DemandStatus>('ALL');
  const [packageFilter, setPackageFilter] = useState<PackageType | 'ALL'>('ALL');
  const [showEmpty, setShowEmpty] = useState(false);

  const timeSlots = useMemo(() => buildTimeSlots(settings.openHour, settings.closeHour), [settings.openHour, settings.closeHour]);
  const demandWeekView = useMemo(() => scheduleWeekViews.find((view) => view.id === demandScheduleWeekId), [scheduleWeekViews, demandScheduleWeekId]);
  const demandAssignments = demandWeekView?.assignments ?? assignments;
  const effectiveBookingDemands = useMemo(() => {
    if (bookingDemands.length || !demandWeekView) return bookingDemands;
    const grouped = new Map<string, { startsAt: string; endsAt: string; planCode: string; planCapacity: number; bookingCount: number }>();
    demandWeekView.bookings
      .filter((booking) => ['REGISTERED', 'ASSIGNED'].includes(booking.status))
      .forEach((booking) => {
        const planCode = booking.packageType === 'GROUP_1_5' ? 'GROUP_1_TO_5' : booking.packageType === 'SEMI_PRIVATE_1_2' ? 'SMALL_GROUP_1_TO_2' : 'PERSONAL_1_TO_1';
        const key = `${booking.date}|${booking.startTime}|${planCode}`;
        const startsAt = new Date(`${booking.date}T${booking.startTime}:00+07:00`).toISOString();
        const endsAt = new Date(new Date(startsAt).getTime() + 60 * 60 * 1000).toISOString();
        const current = grouped.get(key) ?? { startsAt, endsAt, planCode, planCapacity: packageMeta[booking.packageType].capacity, bookingCount: 0 };
        current.bookingCount += 1;
        grouped.set(key, current);
      });
    return [...grouped.values()].map((item) => ({
      scheduleWeekId: demandWeekView.id,
      branchId: '',
      startsAt: item.startsAt,
      endsAt: item.endsAt,
      planCode: item.planCode,
      planCapacity: item.planCapacity,
      bookingCount: item.bookingCount,
      classCount: Math.ceil(item.bookingCount / item.planCapacity),
      projectedSlots: item.planCapacity,
      requiredCoachCount: Math.ceil(item.bookingCount / item.planCapacity),
      availableCoachCountAtSlot: 0,
      totalRequiredCoachCountAtSlot: Math.ceil(item.bookingCount / item.planCapacity),
      missingCoachCountAtSlot: 0,
    }));
  }, [bookingDemands, demandWeekView]);
  const allRows = useMemo(() => operationWeek.flatMap(({ date }) => timeSlots.map((startTime) => {
    const groups = packageTypes.map((type) => {
      const demandRow = effectiveBookingDemands.find((item) => {
        const slot = businessParts(item.startsAt);
        return slot.date === date
          && slot.time === startTime
          && packageTypeFromPlanCode(item.planCode) === type;
      });
      const demand = Number(demandRow?.bookingCount ?? 0);
      const required = Number(demandRow?.requiredCoachCount ?? 0);
      const assigned = demandAssignments.filter((item) => item.date === date && item.startTime === startTime && item.packageType === type).length;
      return { type, demand, required, assigned, missing: Math.max(0, required - assigned) };
    });
    return { date, startTime, groups };
  })), [effectiveBookingDemands, demandAssignments, operationWeek, timeSlots]);
  useEffect(() => {
    if (!operationWeek.some((item) => item.date === selectedDate)) {
      setSelectedDate(operationWeek[0]?.date ?? '');
    }
  }, [operationWeek, selectedDate]);

  const demandRows = allRows.filter((row) => row.groups.some((group) => group.demand > 0));
  const totalDemand = demandRows.flatMap((row) => row.groups).reduce((sum, group) => sum + group.demand, 0);
  const totalRequired = demandRows.flatMap((row) => row.groups).reduce((sum, group) => sum + group.required, 0);
  const totalMissing = demandRows.flatMap((row) => row.groups).reduce((sum, group) => sum + group.missing, 0);
  const visibleRows = allRows.filter((row) => {
    if (row.date !== selectedDate) return false;
    const relevantGroups = row.groups.filter((group) => packageFilter === 'ALL' || group.type === packageFilter);
    const demand = relevantGroups.reduce((sum, group) => sum + group.demand, 0);
    const missing = relevantGroups.reduce((sum, group) => sum + group.missing, 0);
    if (!showEmpty && demand === 0) return false;
    if (statusFilter === 'MISSING' && missing === 0) return false;
    if (statusFilter === 'READY' && (demand === 0 || missing > 0)) return false;
    return true;
  });
  const selectedDay = operationWeek.find((item) => item.date === selectedDate) ?? operationWeek[0];

  const stats = [
    { label: 'Khách đăng ký', value: totalDemand, icon: Users, tone: 'text-[#6f6267] bg-[#f3eeec]' },
    { label: 'Khung giờ có nhu cầu', value: demandRows.length, icon: CalendarClock, tone: 'text-brand-500 bg-brand-50' },
    { label: 'PT cần tổng cộng', value: totalRequired, icon: UserRoundCheck, tone: 'text-emerald-700 bg-[#e8f4ee]' },
    { label: 'PT còn thiếu', value: totalMissing, icon: AlertTriangle, tone: 'text-[#a85140] bg-[#fff0eb]' },
  ];

  return <div className="space-y-5">
    <PageHeader compact eyebrow="NHU CẦU TUẦN SAU" title={`Nhu cầu tuần ${formatOperationWeekRange(operationWeek)}`} actions={<><span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#e1d7d2] bg-white px-4 text-[12px] font-bold text-[#65585d]"><CalendarClock size={16} /> {formatOperationWeekRange(operationWeek)}</span><Link to={`/assignments?date=${selectedDate}`}><Button>Xếp PT ngày này <ArrowRight size={16} /></Button></Link></>} />

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, icon: Icon, tone }) => <Surface className="flex items-center gap-4 p-4" key={label}><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={18} /></span><span><strong className="block text-2xl leading-none">{value}</strong><small className="mt-1.5 block text-[11px] text-[#897c81]">{label}</small></span></Surface>)}</section>

    <Surface className="grid grid-cols-2 gap-2 p-3 sm:grid-cols-4 xl:grid-cols-7">{operationWeek.map((day) => { const dayRows = demandRows.filter((row) => row.date === day.date); const dayBookings = dayRows.flatMap((row) => row.groups).reduce((sum, group) => sum + group.demand, 0); const dayMissing = dayRows.flatMap((row) => row.groups).reduce((sum, group) => sum + group.missing, 0); const active = day.date === selectedDate; return <button className={`rounded-xl border px-3 py-3 text-left transition ${active ? 'border-brand-500 bg-brand-500 text-white shadow-[0_8px_18px_rgba(183,32,87,.18)]' : 'border-[#e5dad5] bg-white hover:border-brand-200 hover:bg-brand-50/40'}`} onClick={() => setSelectedDate(day.date)} key={day.date}><span className={`text-[10px] font-extrabold tracking-[.12em] ${active ? 'text-white/65' : 'text-[#94878c]'}`}>{day.short}</span><strong className="mt-1 block text-sm">{day.label}</strong><small className={`mt-1 block text-[10px] ${active ? 'text-white/75' : dayMissing ? 'font-bold text-[#a85140]' : 'text-[#8d8085]'}`}>{dayBookings} khách{dayMissing ? ` · thiếu ${dayMissing} PT` : dayBookings ? ' · đã đủ PT' : ' · chưa có lịch'}</small></button> })}</Surface>

    <Surface className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[#e9dfda] bg-white/75 p-4 lg:flex-row lg:items-center">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row"><Select className="!mt-0 sm:max-w-[210px]" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as DemandStatus)}><option value="ALL">Tất cả ca có nhu cầu</option><option value="MISSING">Chỉ ca thiếu PT</option><option value="READY">Ca đã đủ PT</option></Select><Select className="!mt-0 sm:max-w-[220px]" value={packageFilter} onChange={(event) => setPackageFilter(event.target.value as PackageType | 'ALL')}><option value="ALL">Tất cả loại gói</option>{packageTypes.map((type) => <option value={type} key={type}>{packageMeta[type].shortName}</option>)}</Select><button className={`inline-flex h-11 items-center justify-center gap-2 rounded-xl border px-3 text-[12px] font-bold transition ${showEmpty ? 'border-brand-200 bg-brand-50 text-brand-500' : 'border-[#dfd5d0] bg-white text-[#776a6f]'}`} onClick={() => setShowEmpty((value) => !value)}>{showEmpty ? <EyeOff size={15} /> : <Eye size={15} />}{showEmpty ? 'Ẩn giờ trống' : 'Hiện giờ trống'}</button></div>
        <span className="inline-flex items-center gap-2 self-start rounded-xl bg-[#f5efec] px-3 py-2 text-[11px] font-bold text-[#76696e] lg:self-auto"><SlidersHorizontal size={14} /> {selectedDay?.name ?? 'Chưa chọn ngày'} · {visibleRows.length} khung giờ</span>
      </div>

      <div className="space-y-3 bg-[#faf7f5]/70 p-4 md:p-5">{visibleRows.map((row) => {
        const groups = row.groups.filter((group) => group.demand > 0 && (packageFilter === 'ALL' || group.type === packageFilter));
        const rowDemand = groups.reduce((sum, group) => sum + group.demand, 0);
        const rowRequired = groups.reduce((sum, group) => sum + group.required, 0);
        const rowAssigned = groups.reduce((sum, group) => sum + group.assigned, 0);
        const rowMissing = groups.reduce((sum, group) => sum + group.missing, 0);
        const firstMissing = groups.find((group) => group.missing > 0);
        if (rowDemand === 0) return <div className="flex items-center justify-between rounded-2xl border border-dashed border-[#dfd5d0] bg-white/70 px-5 py-4" key={row.startTime}><strong className="text-sm">{row.startTime}–{endTime(row.startTime)}</strong><span className="text-xs text-[#a09398]">Không có khách đăng ký</span></div>;
        return <article className={`grid gap-4 rounded-2xl border bg-white p-4 shadow-[0_6px_18px_rgba(52,34,40,.035)] lg:grid-cols-[155px_1fr_180px] lg:items-center ${rowMissing ? 'border-[#efdbd2]' : 'border-[#d9e8e1]'}`} key={row.startTime}>
          <div><p className="text-[10px] font-extrabold tracking-[.14em] text-[#95888d]">KHUNG GIỜ</p><strong className="mt-1.5 block text-lg">{row.startTime}–{endTime(row.startTime)}</strong><p className="mt-1 text-[11px] text-[#8c7f84]">{rowDemand} khách · cần {rowRequired} PT</p></div>
          <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">{groups.map((group) => <div className="rounded-xl border border-[#e8ded9] bg-[#fcfaf9] p-3" key={group.type}><div className="flex items-center justify-between gap-2"><strong className="text-[12px]">{packageMeta[group.type].shortName}</strong><StatusBadge tone={group.missing ? 'warning' : 'success'}>{group.missing ? `Thiếu ${group.missing}` : 'Đã đủ'}</StatusBadge></div><div className="mt-3 flex items-end justify-between"><span><strong className="text-xl">{group.demand}</strong><small className="ml-1 text-[#8d8085]">khách</small></span><span className="text-right text-[10px] leading-4 text-[#82757a]">PT cần {group.required}<br />Đã xếp {group.assigned}</span></div></div>)}</div>
          <div className="flex flex-col items-start gap-3 lg:items-end">{rowMissing ? <><span className="inline-flex items-center gap-2 text-[12px] font-extrabold text-[#a85140]"><AlertTriangle size={16} /> Còn thiếu {rowMissing} PT</span>{firstMissing && <Link to={`/assignments?date=${row.date}&slot=${row.startTime}&type=${firstMissing.type}`}><Button className="!min-h-9 !px-3">Xếp PT cho ca này <ArrowRight size={14} /></Button></Link>}</> : <><span className="inline-flex items-center gap-2 text-[12px] font-extrabold text-emerald-700"><CheckCircle2 size={16} /> Đã đủ sức chứa</span><span className="text-[10px] text-[#8d8085]">{rowAssigned}/{rowRequired} PT đã xếp</span></>}</div>
        </article>;
      })}{visibleRows.length === 0 && <div className="rounded-2xl bg-white"><EmptyState title="Không có khung giờ phù hợp" description="Thử đổi bộ lọc hoặc bật hiển thị giờ trống." /></div>}</div>
    </Surface>
  </div>;
}
