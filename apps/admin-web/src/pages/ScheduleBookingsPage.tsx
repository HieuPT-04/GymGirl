import * as Dialog from '@radix-ui/react-dialog';
import { AlertCircle, CalendarDays, CalendarPlus2, CalendarRange, CheckCircle2, ChevronRight, RotateCcw, Users, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Field, Input, SearchInput, Select, Textarea } from '../components/ui/FormField';
import { Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import { buildTimeSlots, packageMeta, type PackageType } from '../types/admin';
import { isCoachAvailable } from '../utils/scheduling';
import { formatOperationDate, formatOperationWeekRange } from '../utils/week';

const bookingTone = (status: string) => status === 'COMPLETED' || status === 'CHECKED_IN' ? 'success' : status === 'CANCELLED' || status === 'NO_SHOW' ? 'warning' : 'berry';
const sessionLabel = { SCHEDULED: 'Sắp diễn ra', IN_PROGRESS: 'Đang diễn ra', CLOSED: 'Đã chốt', REOPENED: 'Đã mở lại', CANCELLED: 'Đã hủy' } as const;
const packageTypes = Object.keys(packageMeta) as PackageType[];

export function ScheduleBookingsPage() {
  const { customers, coaches, scheduleRequests, scheduleWeekViews, settings, reopenClassSession, createSupplementalClass } = useAdminStore();
  const [searchParams] = useSearchParams();
  const requestedDate = searchParams.get('date');
  const requestedSession = searchParams.get('session');
  const requestedBooking = searchParams.get('booking');
  const requestedWeek = scheduleWeekViews.find((view) =>
    (requestedDate && view.operationWeek.some((day) => day.date === requestedDate))
    || (requestedSession && view.assignments.some((item) => item.id === requestedSession))
    || (requestedBooking && view.bookings.some((item) => item.id === requestedBooking)));
  const [selectedWeekId, setSelectedWeekId] = useState(requestedWeek?.id ?? scheduleWeekViews[0]?.id ?? '');
  const selectedWeek = scheduleWeekViews.find((view) => view.id === selectedWeekId)
    ?? requestedWeek
    ?? scheduleWeekViews[0];
  const bookings = selectedWeek?.bookings ?? [];
  const assignments = selectedWeek?.assignments ?? [];
  const operationWeek = selectedWeek?.operationWeek ?? [];
  const timeSlots = buildTimeSlots(settings.openHour, settings.closeHour);
  const scheduleStatus = selectedWeek?.scheduleStatus ?? 'DRAFT';
  const firstSession = assignments.slice().sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))[0];
  const [selectedDate, setSelectedDate] = useState(requestedDate ?? firstSession?.date ?? operationWeek[0]?.date ?? '');
  const [selectedSessionId, setSelectedSessionId] = useState(requestedSession ?? firstSession?.id ?? '');
  const [search, setSearch] = useState('');
  const [reason, setReason] = useState('Admin điều chỉnh theo xác nhận tại quầy');
  const [supplementalOpen, setSupplementalOpen] = useState(false);
  const [supplementalSlot, setSupplementalSlot] = useState('09:00');
  const [supplementalType, setSupplementalType] = useState<PackageType>('GROUP_1_5');
  const [supplementalCoachId, setSupplementalCoachId] = useState('');
  const [supplementalReason, setSupplementalReason] = useState('Mở thêm lớp theo nhu cầu vận hành');
  const [supplementalBusy, setSupplementalBusy] = useState(false);
  const [reopeningSessionId, setReopeningSessionId] = useState<string | null>(null);

  const daySessions = assignments.filter((item) => item.date === selectedDate).sort((a, b) => a.startTime.localeCompare(b.startTime));
  const selectedSession = daySessions.find((item) => item.id === selectedSessionId) ?? daySessions[0];
  const dayBookings = bookings.filter((item) => item.date === selectedDate && item.status !== 'CANCELLED');
  const unassignedCountForDate = (date: string) => {
    const sessions = assignments.filter((item) => item.date === date);
    const closedOnly = sessions.length > 0 && sessions.every((item) => item.status === 'CLOSED');
    if (closedOnly) return 0;
    return bookings.filter((item) => item.date === date && item.status === 'REGISTERED').length;
  };
  const unassignedDay = unassignedCountForDate(selectedDate);
  const members = selectedSession ? bookings.filter((item) => item.classSessionId === selectedSession.id && item.status !== 'CANCELLED') : [];
  const visibleMembers = members.filter((booking) => (customers.find((customer) => customer.id === booking.customerId)?.name ?? '').toLocaleLowerCase('vi').includes(search.trim().toLocaleLowerCase('vi')));
  const selectedCoach = coaches.find((item) => item.id === selectedSession?.coachId);
  const resolvedCount = members.filter((item) => ['CHECKED_IN', 'NO_SHOW', 'COMPLETED'].includes(item.status)).length;
  const totalUnassigned = operationWeek.reduce((total, day) => total + unassignedCountForDate(day.date), 0);
  const supplementalStartsAt = new Date(`${selectedDate}T${supplementalSlot}:00+07:00`);
  const supplementalSlotIsFuture = !Number.isNaN(supplementalStartsAt.getTime()) && supplementalStartsAt.getTime() > Date.now();
  const supplementalCoaches = coaches.filter((coach) => isCoachAvailable(coach, scheduleRequests, selectedDate, supplementalSlot)
    && !assignments.some((item) => item.date === selectedDate && item.startTime === supplementalSlot && item.coachId === coach.id)
    && assignments.filter((item) => item.date === selectedDate && item.coachId === coach.id).length < coach.maxSlotsPerDay);
  const canOpenSupplemental = selectedWeek?.status === 'PUBLISHED' || selectedWeek?.status === 'IN_PROGRESS';
  useEffect(() => {
    if (requestedWeek && requestedWeek.id !== selectedWeekId) {
      setSelectedWeekId(requestedWeek.id);
      return;
    }
    if (requestedDate) setSelectedDate(requestedDate);
    if (requestedSession && assignments.some((item) => item.id === requestedSession)) setSelectedSessionId(requestedSession);
    if (requestedBooking) {
      const booking = bookings.find((item) => item.id === requestedBooking);
      if (booking) {
        setSelectedDate(booking.date);
        if (booking.classSessionId) setSelectedSessionId(booking.classSessionId);
      }
    }
  }, [assignments, bookings, requestedBooking, requestedDate, requestedSession, requestedWeek, selectedWeekId]);
  useEffect(() => {
    if (!operationWeek.some((item) => item.date === selectedDate)) {
      const firstDateWithData = [...assignments, ...bookings]
        .map((item) => item.date)
        .find((item) => operationWeek.some((day) => day.date === item));
      setSelectedDate(firstDateWithData ?? operationWeek[0]?.date ?? '');
      setSelectedSessionId('');
    }
  }, [assignments, bookings, operationWeek, selectedDate]);

  const selectDate = (date: string) => {
    setSelectedDate(date);
    setSelectedSessionId(assignments.filter((item) => item.date === date).sort((a, b) => a.startTime.localeCompare(b.startTime))[0]?.id ?? '');
    setSearch('');
  };
  const selectWeek = (weekId: string) => {
    const week = scheduleWeekViews.find((item) => item.id === weekId);
    const first = week?.assignments.slice()
      .sort((left, right) => `${left.date}${left.startTime}`.localeCompare(`${right.date}${right.startTime}`))[0];
    setSelectedWeekId(weekId);
    setSelectedDate(first?.date ?? week?.operationWeek[0]?.date ?? '');
    setSelectedSessionId(first?.id ?? '');
    setSearch('');
  };

  const openSupplementalDialog = () => {
    const firstFutureSlot = timeSlots.find((item) => new Date(`${selectedDate}T${item}:00+07:00`).getTime() > Date.now());
    setSupplementalSlot(firstFutureSlot ?? timeSlots[0] ?? '09:00');
    setSupplementalCoachId('');
    setSupplementalOpen(true);
  };

  const submitSupplementalClass = async () => {
    if (!selectedWeek || !supplementalCoachId || !supplementalSlotIsFuture || !supplementalReason.trim()) return;
    setSupplementalBusy(true);
    const id = await createSupplementalClass(selectedWeek.id, {
      date: selectedDate,
      startTime: supplementalSlot,
      coachId: supplementalCoachId,
      packageType: supplementalType,
      reason: supplementalReason,
    });
    setSupplementalBusy(false);
    if (id) {
      setSelectedSessionId(id);
      setSupplementalOpen(false);
    }
  };

  const reopenSession = async (sessionId: string) => {
    if (reopeningSessionId) return;
    setReopeningSessionId(sessionId);
    try {
      await reopenClassSession(sessionId, reason);
    } finally {
      setReopeningSessionId(null);
    }
  };

  return <div className="space-y-4">
    <Surface className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
      <div><p className="text-[10px] font-extrabold tracking-[.18em] text-brand-500">LỊCH & BOOKING · {formatOperationWeekRange(operationWeek)}</p><h2 className="mt-1 text-2xl font-extrabold tracking-[-.04em]">Quản lý lớp theo từng ngày</h2><p className="mt-1 text-xs text-[#81757a]">Chọn ngày, mở một lớp và xử lý đúng danh sách khách của lớp đó.</p></div>
      <div className="flex flex-wrap items-center gap-2"><StatusBadge tone={scheduleStatus === 'PUBLISHED' ? 'success' : 'warning'}>{scheduleStatus === 'PUBLISHED' ? 'Đã công bố' : 'Lịch đang nháp'}</StatusBadge><span className="rounded-xl bg-[#f5efec] px-3 py-2 text-[11px] font-bold text-[#776a6f]">{assignments.length} lớp · {bookings.length} booking</span>{canOpenSupplemental && <Button variant="secondary" onClick={openSupplementalDialog}><CalendarPlus2 size={15} /> Mở lớp bổ sung</Button>}</div>
    </Surface>

    <Dialog.Root open={supplementalOpen} onOpenChange={(open) => { if (!supplementalBusy) setSupplementalOpen(open); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(560px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-[#e5dad5] bg-white p-6 shadow-2xl focus:outline-none">
          <Dialog.Close aria-label="Đóng" className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl text-[#776a6f] transition hover:bg-brand-50 hover:text-brand-500"><X size={17} /></Dialog.Close>
          <p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">LỚP BỔ SUNG · {formatOperationDate(selectedDate)}</p>
          <Dialog.Title className="mt-1.5 text-xl font-extrabold">Mở thêm lớp đã công bố</Dialog.Title>
          <Dialog.Description className="mt-2 max-w-md text-xs leading-5 text-[#887b80]">Lớp được công bố ngay, thông báo cho PT và tự nhận booking đang chờ phù hợp nếu có.</Dialog.Description>

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field label="Khung giờ">
              <Select value={supplementalSlot} onChange={(event) => { setSupplementalSlot(event.target.value); setSupplementalCoachId(''); }}>
                {timeSlots.map((item) => <option key={item} value={item}>{item}–{String(Number(item.slice(0, 2)) + 1).padStart(2, '0')}:00</option>)}
              </Select>
            </Field>
            <Field label="Loại gói">
              <Select value={supplementalType} onChange={(event) => setSupplementalType(event.target.value as PackageType)}>
                {packageTypes.map((item) => <option key={item} value={item}>{packageMeta[item].name}</option>)}
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Field label="PT phụ trách" hint={supplementalSlotIsFuture ? `${supplementalCoaches.length} PT phù hợp với ca này` : 'Ca đã qua hoặc đang diễn ra'}>
                <Select value={supplementalCoachId} onChange={(event) => setSupplementalCoachId(event.target.value)} disabled={!supplementalSlotIsFuture}>
                  <option value="">Chọn PT</option>
                  {supplementalCoaches.map((coach) => <option key={coach.id} value={coach.id}>PT {coach.name} · {coach.employment === 'FULL_TIME' ? 'Full-time' : 'Part-time'}</option>)}
                </Select>
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="Lý do mở lớp">
                <Textarea value={supplementalReason} onChange={(event) => setSupplementalReason(event.target.value)} maxLength={500} />
              </Field>
            </div>
          </div>

          {!supplementalSlotIsFuture && <p className="mt-4 rounded-xl bg-[#fff1ed] px-3 py-2 text-xs font-semibold text-[#a85140]">Chỉ được mở lớp có giờ bắt đầu trong tương lai.</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Dialog.Close asChild><Button variant="secondary" disabled={supplementalBusy}>Hủy</Button></Dialog.Close>
            <Button disabled={!supplementalCoachId || !supplementalSlotIsFuture || !supplementalReason.trim()} loading={supplementalBusy} loadingText="Đang mở lớp…" onClick={() => void submitSupplementalClass()}>Mở và công bố lớp</Button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    {scheduleWeekViews.length > 1 && <Surface className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center">
      <span className="inline-flex items-center gap-2 px-1 text-[11px] font-extrabold text-[#6f6267]"><CalendarDays size={15} /> Chọn tuần</span>
      <div className="grid flex-1 gap-2 sm:grid-cols-2">{scheduleWeekViews.map((view, index) => {
        const active = view.id === selectedWeek?.id;
        const pending = view.operationWeek.reduce((total, day) => {
          const daySessions = view.assignments.filter((item) => item.date === day.date);
          const closedOnly = daySessions.length > 0 && daySessions.every((item) => item.status === 'CLOSED');
          if (closedOnly) return total;
          return total + view.bookings.filter((item) => item.date === day.date && item.status === 'REGISTERED').length;
        }, 0);
        return <button className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition ${active ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/10' : 'border-[#e6dcd7] bg-white hover:border-brand-200'}`} onClick={() => selectWeek(view.id)} key={view.id}><div><span className={`text-[9px] font-black tracking-[.13em] ${active ? 'text-brand-500' : 'text-[#968a8e]'}`}>{index === 0 ? 'TUẦN HIỆN TẠI' : 'TUẦN KẾ TIẾP'}</span><strong className="mt-1 block text-[13px]">{formatOperationWeekRange(view.operationWeek)}</strong></div><div className="text-right"><StatusBadge tone={view.scheduleStatus === 'PUBLISHED' ? 'success' : pending ? 'warning' : 'neutral'}>{view.scheduleStatus === 'PUBLISHED' ? 'Đã công bố' : pending ? `${pending} chờ PT` : 'Đang chuẩn bị'}</StatusBadge></div></button>;
      })}</div>
    </Surface>}

    <Surface className="overflow-x-auto p-2">
      <div className="grid min-w-[980px] grid-cols-7 gap-2 lg:min-w-0">{operationWeek.map((day) => { const count = bookings.filter((item) => item.date === day.date && item.status !== 'CANCELLED').length; const classes = assignments.filter((item) => item.date === day.date).length; const pending = unassignedCountForDate(day.date); const active = selectedDate === day.date; return <button className={`flex min-h-[68px] min-w-0 flex-col justify-center rounded-xl border px-3 py-2.5 text-left transition ${active ? 'border-[#2b2025] bg-[#2b2025] text-white shadow-md' : pending ? 'border-[#efc7bc] bg-[#fff9f6] hover:border-brand-300' : 'border-[#e6dcd7] bg-white hover:border-brand-200'}`} onClick={() => selectDate(day.date)} key={day.date}><div className="flex w-full min-w-0 items-center justify-between gap-2"><span className={`truncate whitespace-nowrap text-[9px] font-black tracking-[.12em] ${active ? 'text-white/60' : 'text-[#968a8e]'}`}>{day.short} · {day.label}</span>{pending > 0 && <span className={`grid min-w-5 shrink-0 place-items-center rounded-full px-1 text-[9px] font-black ${active ? 'bg-white text-brand-500' : 'bg-[#b9523f] text-white'}`}>{pending}</span>}</div><strong className="mt-1 block whitespace-nowrap text-[13px]">{classes} lớp · {count} khách</strong></button>; })}</div>
    </Surface>

    {unassignedDay > 0 && <div className="flex flex-col gap-3 rounded-2xl border border-[#efc8bd] bg-[#fff8f5] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-xl bg-[#fee9e2] text-[#a85140]"><AlertCircle size={17} /></span><strong className="text-sm">{unassignedDay} booking chưa được phân PT</strong></div><Link to={`/assignments?date=${selectedDate}`}><Button className="!min-h-9 !px-3">Xếp PT <ChevronRight size={14} /></Button></Link></div>}

    <div className="grid gap-4 xl:grid-cols-[340px_minmax(0,1fr)]">
      <Surface className="overflow-hidden">
        <div className="flex items-center justify-between border-b px-4 py-3"><div><p className="text-[9px] font-extrabold tracking-[.14em] text-brand-500">DANH SÁCH LỚP</p><h3 className="mt-1 text-sm font-extrabold">{formatOperationDate(selectedDate)}</h3></div><StatusBadge tone="neutral">{daySessions.length} lớp</StatusBadge></div>
        <div className="grid gap-2 p-3">{daySessions.length ? daySessions.map((session) => { const sessionMembers = bookings.filter((item) => item.classSessionId === session.id && item.status !== 'CANCELLED'); const coach = coaches.find((item) => item.id === session.coachId); const active = selectedSession?.id === session.id; return <button className={`rounded-2xl border p-3 text-left transition ${active ? 'border-brand-400 bg-brand-50 shadow-[0_8px_18px_rgba(183,32,87,.09)]' : 'border-[#e9dfda] bg-white hover:border-brand-200'}`} onClick={() => { setSelectedSessionId(session.id); setSearch(''); }} key={session.id}><div className="flex items-start justify-between gap-2"><div><strong className="text-[14px]">{session.startTime}–{session.endTime}</strong><p className="mt-1 text-[11px] font-semibold text-[#706469]">{packageMeta[session.packageType].shortName}</p></div><StatusBadge tone={session.status === 'CLOSED' ? 'success' : session.status === 'IN_PROGRESS' || session.status === 'REOPENED' ? 'warning' : 'berry'}>{sessionLabel[session.status]}</StatusBadge></div><div className="mt-3 flex items-center justify-between border-t border-[#eee5e1] pt-2 text-[10px] text-[#8b7f83]"><span>PT {coach?.name}</span><strong>{sessionMembers.length}/{session.capacity} khách</strong></div></button>; }) : <div className="px-4 py-10 text-center"><CalendarRange className="mx-auto text-[#c6babd]" size={26} /><strong className="mt-3 block text-sm">Chưa có lớp trong ngày</strong><p className="mt-1 text-xs text-[#94888c]">Booking chờ cần được phân PT trước.</p></div>}</div>
      </Surface>

      <Surface className="overflow-hidden">
        {selectedSession ? <>
          <div className="border-b px-5 py-4"><div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between"><div><div className="flex flex-wrap items-center gap-2"><p className="text-[9px] font-extrabold tracking-[.14em] text-brand-500">CHI TIẾT LỚP · {selectedSession.id.toUpperCase()}</p><StatusBadge tone={selectedSession.status === 'CLOSED' ? 'success' : selectedSession.status === 'IN_PROGRESS' || selectedSession.status === 'REOPENED' ? 'warning' : 'berry'}>{sessionLabel[selectedSession.status]}</StatusBadge></div><h3 className="mt-2 text-xl font-extrabold">{selectedSession.startTime}–{selectedSession.endTime} · {packageMeta[selectedSession.packageType].shortName}</h3><p className="mt-1 text-xs text-[#85797d]">PT {selectedCoach?.name} · {members.length}/{selectedSession.capacity} khách · {resolvedCount}/{members.length} đã xử lý điểm danh</p><p className="mt-2 text-[11px] font-semibold text-[#9a7f89]">PT điểm danh và chốt lớp trên ứng dụng. Admin theo dõi kết quả và chỉ mở lại khi cần điều chỉnh.</p></div><div className="flex flex-wrap gap-2">{selectedSession.status === 'CLOSED' && <Button variant="secondary" disabled={(selectedSession.reopenCount ?? 0) >= 1} loading={reopeningSessionId === selectedSession.id} loadingText="Đang mở lại…" onClick={() => void reopenSession(selectedSession.id)}><RotateCcw size={15} /> Mở lại lớp</Button>}</div></div>
            {selectedSession.status === 'CLOSED' && <div className="mt-4 rounded-xl bg-emerald-50 px-3 py-2 text-[11px] text-emerald-800"><CheckCircle2 className="mr-1 inline" size={13} /><strong>Đã chốt:</strong> {selectedSession.closedNote}</div>}
            {selectedSession.status === 'CLOSED' && (selectedSession.reopenCount ?? 0) < 1 && <label className="mt-3 block"><span className="mb-1 block text-[10px] font-bold text-[#81757a]">LÝ DO MỞ LẠI · BẮT BUỘC</span><Input className="!mt-0" value={reason} onChange={(event) => setReason(event.target.value)} /></label>}
          </div>

          <div className="flex flex-col gap-3 border-b bg-[#fcfaf9] px-5 py-3 sm:flex-row sm:items-center sm:justify-between"><SearchInput className="max-w-sm flex-1" value={search} onChange={(event) => setSearch(event.target.value)} onClear={() => setSearch('')} placeholder="Tìm khách trong lớp" /><span className="inline-flex items-center gap-2 text-[11px] font-bold text-[#776a6f]"><Users size={14} /> {visibleMembers.length} khách</span></div>

          <div className="divide-y divide-[#eee5e1]">{visibleMembers.map((booking) => { const customer = customers.find((item) => item.id === booking.customerId); const highlighted = booking.id === searchParams.get('booking'); return <div className={`grid gap-3 px-5 py-4 md:grid-cols-[minmax(170px,1fr)_150px_minmax(220px,auto)] md:items-center ${highlighted ? 'bg-brand-50 ring-1 ring-inset ring-brand-200' : ''}`} key={booking.id}><div><strong className="text-sm">{customer?.name}</strong><p className="mt-0.5 text-[10px] text-[#94888c]">{customer?.code} · {booking.packageId}</p></div><StatusBadge tone={bookingTone(booking.status)}>{booking.status}</StatusBadge><div className="text-[11px] font-semibold text-[#887b80] md:text-right">{booking.status === 'ASSIGNED' ? 'Chờ PT điểm danh' : booking.status === 'CHECKED_IN' ? 'PT đã ghi nhận có mặt' : booking.status === 'NO_SHOW' ? 'PT ghi nhận vắng' : booking.status === 'COMPLETED' ? 'Đã tính buổi tập' : 'Đã cập nhật'}</div></div>; })}{!visibleMembers.length && <div className="px-5 py-12 text-center"><Users className="mx-auto text-[#c6babd]" size={26} /><strong className="mt-3 block text-sm">Không có khách phù hợp</strong><p className="mt-1 text-xs text-[#94888c]">Kiểm tra từ khóa hoặc quay lại màn xếp PT.</p></div>}</div>
        </> : <div className="grid min-h-[420px] place-items-center p-8 text-center"><div><CalendarRange className="mx-auto text-[#c5b8bd]" size={32} /><strong className="mt-3 block">Chọn một ngày có lớp</strong><p className="mt-1 text-sm text-[#95898d]">Chi tiết và điểm danh sẽ xuất hiện tại đây.</p></div></div>}
      </Surface>
    </div>

    {totalUnassigned > 0 && <p className="text-center text-[10px] font-semibold text-[#8d8085]">Toàn tuần còn {totalUnassigned} booking chưa phân PT.</p>}
  </div>;
}
