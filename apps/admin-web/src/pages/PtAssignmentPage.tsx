import { AlertCircle, ArrowRight, CalendarX2, CheckCircle2, Send, Trash2, UserRoundPlus } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { SearchInput, Select } from '../components/ui/FormField';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import { buildTimeSlots, packageMeta, type PackageType } from '../types/admin';
import { getRequiredCoachCount, isCoachAvailable } from '../utils/scheduling';
import { formatOperationWeekRange } from '../utils/week';

const types = Object.keys(packageMeta) as PackageType[];

export function PtAssignmentPage() {
  const {
    bookings,
    assignments,
    coaches,
    customers,
    scheduleRequests,
    scheduleStatus,
    operationWeek,
    assignCoach,
    removeAssignment,
    publishSchedule,
    settings,
  } = useAdminStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialSlot = searchParams.get('slot');
  const initialType = searchParams.get('type') as PackageType | null;
  const initialDate = searchParams.get('date');
  const timeSlots = useMemo(() => buildTimeSlots(settings.openHour, settings.closeHour), [settings.openHour, settings.closeHour]);
  const [date, setDate] = useState(operationWeek.some((item) => item.date === initialDate) ? initialDate! : operationWeek[0]?.date ?? '');
  const [slot, setSlot] = useState(timeSlots.includes(initialSlot ?? '') ? initialSlot! : '09:00');
  const [type, setType] = useState<PackageType>(initialType && types.includes(initialType) ? initialType : 'GROUP_1_5');
  const [coachId, setCoachId] = useState('');
  const [queueSearch, setQueueSearch] = useState('');
  const [queueType, setQueueType] = useState<PackageType | 'ALL'>('ALL');
  const [publishing, setPublishing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [removingSessionId, setRemovingSessionId] = useState<string | null>(null);
  useEffect(() => {
    if (!timeSlots.includes(slot)) setSlot(timeSlots[0] ?? '09:00');
  }, [slot, timeSlots]);

  const handlePublish = async () => {
    if (publishing || scheduleStatus === 'PUBLISHED') return;
    setPublishing(true);
    try {
      await publishSchedule();
    } finally {
      setPublishing(false);
    }
  };

  const handleAssign = async () => {
    if (assigning || !coachId || demand === 0) return;
    setAssigning(true);
    try {
      if (await assignCoach(date, slot, coachId, type)) setCoachId('');
    } finally {
      setAssigning(false);
    }
  };

  const handleRemove = async (classSessionId: string) => {
    if (removingSessionId) return;
    setRemovingSessionId(classSessionId);
    try {
      await removeAssignment(classSessionId);
    } finally {
      setRemovingSessionId(null);
    }
  };

  const pendingGroups = useMemo(() => {
    const weekDates = new Set<string>(operationWeek.map((item) => item.date));
    const grouped = new Map<string, {
      date: string;
      startTime: string;
      endTime: string;
      packageType: PackageType;
      customerNames: string[];
      remainingCount: number;
    }>();

    bookings.filter((item) => item.status === 'REGISTERED' && weekDates.has(item.date)).forEach((booking) => {
      const key = `${booking.date}-${booking.startTime}-${booking.packageType}`;
      const current = grouped.get(key) ?? {
        date: booking.date,
        startTime: booking.startTime,
        endTime: booking.endTime,
        packageType: booking.packageType,
        customerNames: [],
        remainingCount: 0,
      };
      const customer = customers.find((item) => item.id === booking.customerId);
      current.customerNames.push(customer?.name ?? 'Khách chưa rõ');
      grouped.set(key, current);
    });

    return [...grouped.values()].map((group) => ({
      ...group,
      remainingCount: Math.max(0, group.customerNames.length - assignments.filter((item) => item.date === group.date && item.startTime === group.startTime && item.packageType === group.packageType).reduce((sum, item) => sum + item.capacity, 0)),
    })).filter((group) => group.remainingCount > 0).sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime) || a.packageType.localeCompare(b.packageType));
  }, [bookings, customers, assignments, operationWeek]);
  useEffect(() => {
    if (!operationWeek.some((item) => item.date === date)) {
      const firstPendingDate = pendingGroups[0]?.date;
      setDate(firstPendingDate ?? operationWeek[0]?.date ?? '');
    }
  }, [date, operationWeek, pendingGroups]);

  const normalizedSearch = queueSearch.trim().toLocaleLowerCase('vi');
  const pendingGroupsForDate = useMemo(
    () => pendingGroups.filter((item) => item.date === date),
    [pendingGroups, date],
  );
  const visiblePendingGroups = useMemo(() => pendingGroupsForDate.filter((item) => {
    const day = operationWeek.find((entry) => entry.date === item.date);
    const searchable = `${day?.short} ${day?.label} ${item.startTime} ${item.endTime} ${packageMeta[item.packageType].name} ${item.customerNames.join(' ')}`.toLocaleLowerCase('vi');
    return (queueType === 'ALL' || item.packageType === queueType) && (!normalizedSearch || searchable.includes(normalizedSearch));
  }), [pendingGroupsForDate, operationWeek, queueType, normalizedSearch]);

  const selectGroup = (nextDate: string, nextSlot: string, nextType: PackageType) => {
    setDate(nextDate);
    setSlot(nextSlot);
    setType(nextType);
    setCoachId('');
    setSearchParams({ date: nextDate, slot: nextSlot, type: nextType });
  };

  const demand = bookings.filter((item) => item.date === date && item.startTime === slot && item.packageType === type && item.status !== 'CANCELLED').length;
  const relevant = assignments.filter((item) => item.date === date && item.startTime === slot && item.packageType === type);
  const required = getRequiredCoachCount(demand, type);

  useEffect(() => {
    if (!date || demand > 0) return;
    const firstPending = pendingGroupsForDate[0];
    if (!firstPending) {
      setCoachId('');
      return;
    }
    setSlot(firstPending.startTime);
    setType(firstPending.packageType);
    setCoachId('');
    setSearchParams({ date, slot: firstPending.startTime, type: firstPending.packageType });
  }, [date, demand, pendingGroupsForDate, setSearchParams]);

  const eligible = useMemo(() => coaches.filter((coach) => isCoachAvailable(coach, scheduleRequests, date, slot)
    && !assignments.some((item) => item.date === date && item.startTime === slot && item.coachId === coach.id)
    && assignments.filter((item) => item.date === date && item.coachId === coach.id).length < coach.maxSlotsPerDay), [coaches, scheduleRequests, assignments, date, slot]);
  const unassignedCount = pendingGroups.reduce((total, item) => total + item.remainingCount, 0);
  const unassignedCountForDate = pendingGroupsForDate.reduce((total, item) => total + item.remainingCount, 0);

  const availableCoachCount = (group: (typeof pendingGroups)[number]) => coaches.filter((coach) => isCoachAvailable(coach, scheduleRequests, group.date, group.startTime)
    && !assignments.some((item) => item.date === group.date && item.startTime === group.startTime && item.coachId === coach.id)
    && assignments.filter((item) => item.date === group.date && item.coachId === coach.id).length < coach.maxSlotsPerDay).length;
  const selectedDay = operationWeek.find((item) => item.date === date);
  const selectedCustomers = bookings.filter((item) => item.date === date && item.startTime === slot && item.packageType === type && item.status !== 'CANCELLED').map((booking) => customers.find((item) => item.id === booking.customerId)?.name ?? 'Khách chưa rõ');

  return <div className="space-y-4">
    <PageHeader
      compact
      eyebrow={`XẾP LỊCH PT · TUẦN ${formatOperationWeekRange(operationWeek)}`}
      title="Bàn điều phối lịch tuần"
      actions={<Button onClick={() => void handlePublish()} disabled={scheduleStatus === 'PUBLISHED'} loading={publishing} loadingText="Đang công bố tuần…"><Send size={16} /> {scheduleStatus === 'PUBLISHED' ? 'Lịch tuần đã công bố' : 'Kiểm tra & công bố tuần'}</Button>}
    />

    <Surface className="grid grid-cols-2 gap-2 p-2.5 sm:grid-cols-4 xl:grid-cols-7">
      {operationWeek.map((day) => {
        const dayBookings = bookings.filter((item) => item.date === day.date && item.status !== 'CANCELLED');
        const dayPending = pendingGroups.filter((item) => item.date === day.date);
        const unassigned = dayPending.reduce((total, item) => total + item.remainingCount, 0);
        const active = day.date === date;
        return <button
          className={`relative rounded-xl border px-3 py-3 text-left transition ${active ? 'border-brand-500 bg-brand-500 text-white shadow-[0_8px_18px_rgba(183,32,87,.18)]' : unassigned ? 'border-[#efbcae] bg-[#fff8f5] hover:border-brand-300' : 'border-[#e5dad5] bg-white hover:border-brand-200'}`}
          onClick={() => {
            const firstPending = dayPending[0];
            if (firstPending) selectGroup(day.date, firstPending.startTime, firstPending.packageType);
            else selectGroup(day.date, slot, type);
          }}
          key={day.date}
        >
          {unassigned > 0 && <span className={`absolute right-2 top-2 grid min-w-5 place-items-center rounded-full px-1 text-[9px] font-black ${active ? 'bg-white text-brand-500' : 'bg-[#b9523f] text-white'}`}>{unassigned}</span>}
          <span className={`text-[10px] font-extrabold tracking-[.12em] ${active ? 'text-white/65' : 'text-[#94878c]'}`}>{day.short}</span>
          <strong className="mt-1 block text-sm">{day.label}</strong>
          <small className={`mt-1 block text-[10px] ${active ? 'text-white/75' : unassigned ? 'font-bold text-[#a85140]' : 'text-[#8d8085]'}`}>{dayBookings.length} booking{unassigned ? ` · ${unassigned} cần xếp` : dayBookings.length ? ' · đã xếp' : ' · trống'}</small>
        </button>;
      })}
    </Surface>

    <Surface className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-[#eadfd9] bg-white/75 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className={`grid size-9 place-items-center rounded-xl ${unassignedCountForDate ? 'bg-[#fff0ec] text-[#b9523f]' : 'bg-emerald-50 text-emerald-700'}`}>{unassignedCountForDate ? <AlertCircle size={17} /> : <CheckCircle2 size={17} />}</span>
          <div><p className="text-[9px] font-black tracking-[.14em] text-brand-500">HÀNG CHỜ PHÂN PT · {selectedDay?.short} {selectedDay?.label}</p><h2 className="mt-0.5 text-[16px] font-extrabold">{unassignedCountForDate ? `${unassignedCountForDate} booking · ${pendingGroupsForDate.length} nhóm cần xử lý` : 'Ngày này không có booking cần xếp'}</h2></div>
        </div>
        <div className="grid gap-2 sm:grid-cols-[minmax(230px,1fr)_180px]">
          <SearchInput className="!mt-0" placeholder="Tìm ngày, giờ hoặc khách..." value={queueSearch} onChange={(event) => setQueueSearch(event.target.value)} onClear={() => setQueueSearch('')} />
          <Select className="!mt-0" value={queueType} onChange={(event) => setQueueType(event.target.value as PackageType | 'ALL')}>
            <option value="ALL">Tất cả loại gói</option>
            {types.map((item) => <option key={item} value={item}>{packageMeta[item].name}</option>)}
          </Select>
        </div>
      </div>

      <div className="grid xl:grid-cols-[390px_minmax(0,1fr)]">
        <aside className="border-b border-[#eadfd9] bg-[#faf7f5]/70 xl:border-b-0 xl:border-r">
          <div className="flex items-center justify-between border-b px-4 py-3"><strong className="text-[12px]">Việc cần xử lý</strong><StatusBadge tone={visiblePendingGroups.length ? 'warning' : 'success'}>{visiblePendingGroups.length} nhóm</StatusBadge></div>
          <div className="grid max-h-[620px] gap-2 overflow-y-auto p-3" key={date}>{visiblePendingGroups.length ? visiblePendingGroups.map((group) => {
            const day = operationWeek.find((item) => item.date === group.date);
            const coachesAvailable = availableCoachCount(group);
            const selected = group.date === date && group.startTime === slot && group.packageType === type;
            return <button className={`group rounded-xl border p-3 text-left transition ${selected ? 'border-brand-500 bg-brand-50 shadow-[0_6px_16px_rgba(183,32,87,.1)]' : 'border-[#e8ddd8] bg-white hover:border-brand-300'}`} key={`${group.date}-${group.startTime}-${group.packageType}`} onClick={() => selectGroup(group.date, group.startTime, group.packageType)}>
              <div className="flex items-center justify-between gap-3"><div><span className="text-[9px] font-black tracking-[.12em] text-brand-500">{day?.short} · {day?.label}</span><strong className="mt-1 block text-[14px]">{group.startTime}–{group.endTime}</strong></div><ArrowRight size={15} className={`shrink-0 transition ${selected ? 'text-brand-500' : 'text-[#b4a8ac] group-hover:translate-x-0.5 group-hover:text-brand-500'}`} /></div>
              <p className="mt-2 text-[11px] font-bold">{packageMeta[group.packageType].shortName} · còn {group.remainingCount} khách cần lớp</p><p className="mt-1 truncate text-[10px] text-[#8a7e82]">{group.customerNames.join(' · ')}</p>
              <div className="mt-2 flex items-center justify-between border-t border-[#eee4df] pt-2"><span className={`text-[10px] font-bold ${coachesAvailable ? 'text-emerald-700' : 'text-[#a85140]'}`}>{coachesAvailable ? `${coachesAvailable} PT phù hợp` : 'Chưa có PT rảnh'}</span><span className="text-[10px] text-[#8d8085]">Cần {getRequiredCoachCount(group.customerNames.length, group.packageType)} PT</span></div>
            </button>;
          }) : <div className="rounded-xl border border-dashed border-[#dfd2cd] bg-white p-8 text-center"><CheckCircle2 className="mx-auto text-emerald-700" size={22} /><strong className="mt-2 block text-[12px]">{pendingGroupsForDate.length ? 'Không có kết quả' : 'Ngày này không có booking cần xếp'}</strong><p className="mt-1 text-[10px] text-[#8a7e82]">{pendingGroupsForDate.length ? 'Thử đổi bộ lọc.' : 'Chọn ngày có số booking cần xếp để tiếp tục.'}</p></div>}</div>
        </aside>

        <section className="min-w-0 bg-white">
          {demand === 0 ? (
            <div className="grid min-h-[360px] place-items-center px-6 py-12 text-center">
              <div>
                <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-50 text-brand-500">
                  <CalendarX2 size={22} />
                </span>
                <strong className="mt-4 block text-base">Ngày này chưa có booking cần phân PT</strong>
                <p className="mt-1.5 text-[11px] text-[#8a7e82]">
                  Chọn ngày có booking trong tuần để xem khách và phân PT.
                </p>
              </div>
            </div>
          ) : (
            <>
          <div className="flex flex-col gap-3 border-b px-5 py-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex flex-wrap items-center gap-2"><p className="text-[9px] font-black tracking-[.14em] text-brand-500">CA ĐANG CHỌN · {selectedDay?.short} {selectedDay?.label}</p><StatusBadge tone={eligible.length ? 'success' : 'warning'}>{eligible.length} PT phù hợp</StatusBadge></div><h3 className="mt-1.5 text-xl font-extrabold">{slot}–{String(Number(slot.slice(0, 2)) + 1).padStart(2, '0')}:00 · {packageMeta[type].shortName}</h3><p className="mt-1 text-[11px] text-[#85797d]">{selectedCustomers.join(' · ') || 'Không có khách trong nhóm này'}</p></div><div className="flex gap-2">{[{ label: 'Khách', value: demand }, { label: 'PT cần', value: required }, { label: 'Đã xếp', value: relevant.length }].map((item) => <div className="min-w-[72px] rounded-xl bg-[#f7f2f0] px-3 py-2 text-center" key={item.label}><strong className="block text-lg leading-none">{item.value}</strong><small className="mt-1 block text-[9px] font-bold text-[#897c81]">{item.label}</small></div>)}</div></div>

          <div className="grid gap-4 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,.72fr)]">
            <div>
              <div className="flex items-center justify-between"><div><p className="text-[9px] font-black tracking-[.13em] text-[#95888d]">PT ĐỦ ĐIỀU KIỆN</p><h4 className="mt-1 text-sm font-extrabold">Chọn PT phụ trách ca này</h4></div><span className="text-[10px] text-[#8d8085]">Đã lọc trùng ca và quá tải</span></div>
              {eligible.length ? <div className="mt-3 grid gap-2 2xl:grid-cols-2">{eligible.map((coach) => { const selected = coach.id === coachId; const assignedToday = assignments.filter((item) => item.date === date && item.coachId === coach.id).length; return <button className={`flex items-center gap-3 rounded-xl border p-3 text-left transition ${selected ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/10' : 'border-[#e8ddd8] bg-white hover:border-brand-300'}`} onClick={() => setCoachId(coach.id)} key={coach.id}><span className={`grid size-9 shrink-0 place-items-center rounded-xl text-[10px] font-black ${selected ? 'bg-brand-500 text-white' : 'bg-[#f3eeec] text-[#6f6267]'}`}>{coach.name.split(' ').map((word) => word[0]).slice(-2).join('')}</span><div className="min-w-0 flex-1"><strong className="block truncate text-[12px]">PT {coach.name}</strong><p className="mt-0.5 truncate text-[10px] text-[#8a7d82]">{coach.employment === 'FULL_TIME' ? 'Full-time · có ca' : 'Part-time · đã duyệt'} · {assignedToday}/{coach.maxSlotsPerDay} lớp hôm nay</p></div>{selected && <CheckCircle2 size={16} className="shrink-0 text-brand-500" />}</button>; })}</div> : <div className="mt-3 rounded-xl border border-dashed border-[#efcfc5] bg-[#fff8f5] p-6 text-center"><AlertCircle className="mx-auto text-[#a85140]" size={20} /><strong className="mt-2 block text-[12px]">Chưa có PT phù hợp</strong><p className="mt-1 text-[10px] text-[#8a6f68]">Kiểm tra lịch Part-time hoặc tải làm việc trong ngày.</p></div>}
              <Button className="mt-3 w-full" disabled={!coachId || demand === 0} loading={assigning} loadingText="Đang phân PT…" onClick={() => void handleAssign()}><UserRoundPlus size={16} /> Phân PT và tự chia {demand} khách</Button>
            </div>

              <div className="rounded-2xl bg-[#faf7f5] p-4"><div className="flex items-center justify-between"><h4 className="text-[12px] font-extrabold">PT đã phân trong nhóm</h4><StatusBadge tone={relevant.length >= required ? 'success' : 'warning'}>{relevant.length}/{required}</StatusBadge></div><div className="mt-3 grid gap-2">{relevant.length ? relevant.map((item) => { const coach = coaches.find((entry) => entry.id === item.coachId); const customerCount = bookings.filter((booking) => booking.classSessionId === item.id && booking.status !== 'CANCELLED').length; return <div className="flex items-center gap-3 rounded-xl border border-[#e5dad5] bg-white p-3" key={item.id}><span className="grid size-9 place-items-center rounded-xl bg-brand-100 text-[10px] font-bold text-brand-500">{coach?.name.split(' ').map((word) => word[0]).slice(-2).join('')}</span><div className="min-w-0 flex-1"><strong className="block truncate text-[11px]">PT {coach?.name}</strong><p className="mt-0.5 text-[10px] text-[#8d8085]">{customerCount}/{item.capacity} khách</p></div><button aria-busy={removingSessionId === item.id} disabled={Boolean(removingSessionId)} aria-label={`Gỡ PT ${coach?.name}`} className="grid size-8 place-items-center rounded-lg text-[#9a8d92] transition hover:bg-[#fff0eb] hover:text-[#a85140] disabled:cursor-not-allowed disabled:opacity-45" onClick={() => void handleRemove(item.id)}>{removingSessionId === item.id ? <span className="size-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" /> : <Trash2 size={14} />}</button></div>; }) : <div className="rounded-xl border border-dashed border-[#dfd2cd] bg-white p-5 text-center text-[10px] text-[#95898d]">Chưa phân PT cho nhóm này.</div>}</div>
              <div className="mt-4 border-t border-[#e6dcd7] pt-3"><div className="flex items-center gap-2"><CheckCircle2 size={15} className={unassignedCount ? 'text-[#a85140]' : 'text-emerald-700'} /><strong className="text-[11px]">Trạng thái công bố tuần</strong></div><p className="mt-1 text-[10px] leading-4 text-[#817479]">{unassignedCount ? `Còn ${unassignedCount} booking chưa được phân PT.` : 'Mọi booking đã đúng loại gói và sức chứa.'}</p></div>
            </div>
          </div>
            </>
          )}
        </section>
      </div>
    </Surface>
  </div>;
}
