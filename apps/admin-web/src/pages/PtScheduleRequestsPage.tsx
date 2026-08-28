import { CalendarDays, Check, ChevronDown, ChevronUp, Clock3, SlidersHorizontal, UserRoundCheck, UsersRound, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { SearchInput, Select } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import { buildTimeSlots, formatOpeningHours } from '../types/admin';
import { formatOperationWeekRange } from '../utils/week';

type DateFilter = 'ALL' | string;

const endTime = (startTime: string) => `${String(Number(startTime.slice(0, 2)) + 1).padStart(2, '0')}:00`;
const formatLeaveDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Chưa có ngày';
const formatLeaveTime = (value?: string | null) => value ? new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--:--';
const requestStatusLabel = (status: string) => ({ PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' }[status] ?? status);
export function PtScheduleRequestsPage() {
  const { scheduleRequests, coachChangeRequests, coaches, operationWeek, settings, reviewCoachChangeRequest, reassignClassCoach } = useAdminStore();
  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState<DateFilter>('ALL');
  const [changeReason, setChangeReason] = useState('Đã kiểm tra nhu cầu vận hành và lịch lớp');
  const [showFullTime, setShowFullTime] = useState(false);
  const [processingRequest, setProcessingRequest] = useState<string | null>(null);
  const [replacementBySession, setReplacementBySession] = useState<Record<string, string>>({});

  const reviewRequest = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    if (processingRequest) return;
    setProcessingRequest(`${id}:${decision}`);
    try {
      await reviewCoachChangeRequest(id, decision, changeReason);
    } finally {
      setProcessingRequest(null);
    }
  };

  const fullTimeCoaches = coaches.filter((item) => item.employment === 'FULL_TIME');
  const timeSlots = buildTimeSlots(settings.openHour, settings.closeHour);
  const openingHoursLabel = formatOpeningHours(settings.openHour, settings.closeHour);
  const partTimeCoaches = coaches.filter((item) => item.employment === 'PART_TIME');
  const partTimeCoachIds = new Set(partTimeCoaches.map((item) => item.id));
  const partTimeRequests = scheduleRequests.filter((item) => partTimeCoachIds.has(item.coachId));
  const pendingChanges = coachChangeRequests.filter((item) => item.status === 'PENDING');
  const groups = useMemo(() => partTimeCoaches.map((coach) => {
    const allRequests = partTimeRequests.filter((item) => item.coachId === coach.id);
    const visibleRequests = allRequests.filter((item) => dateFilter === 'ALL' || item.date === dateFilter);
    return { coach, allRequests, visibleRequests };
  }).filter(({ coach, visibleRequests }) => visibleRequests.length > 0 && `${coach.name} ${coach.code}`.toLowerCase().includes(search.trim().toLowerCase())), [partTimeCoaches, partTimeRequests, search, dateFilter]);

  const resetFilters = () => { setSearch(''); setDateFilter('ALL'); };
  const classDate = (startsAt: string) => new Date(startsAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' });
  const classStartTime = (startsAt: string) => new Date(startsAt).toLocaleTimeString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
  const eligibleReplacementCoaches = (requestCoachId: string, startsAt: string) => {
    const date = classDate(startsAt);
    const startTime = classStartTime(startsAt);
    return coaches.filter((coach) =>
      coach.id !== requestCoachId
      && coach.status === 'ACTIVE'
      && (coach.employment === 'FULL_TIME' || scheduleRequests.some((entry) => entry.coachId === coach.id && entry.status === 'APPROVED' && entry.date === date && entry.startTime === startTime)));
  };

  const stats = [
    { label: 'PT Part-time đã gửi', value: new Set(partTimeRequests.map((item) => item.coachId)).size, icon: UserRoundCheck, tone: 'text-[#6f6267] bg-[#f3eeec]' },
    { label: 'Khung giờ khả dụng', value: partTimeRequests.length, icon: Clock3, tone: 'text-emerald-700 bg-[#e8f4ee]' },
    { label: 'Yêu cầu cần xử lý', value: pendingChanges.length, icon: Check, tone: 'text-brand-500 bg-brand-50' },
    { label: 'PT Full-time tự động', value: fullTimeCoaches.length, icon: UsersRound, tone: 'text-[#6f6267] bg-[#f3eeec]' },
  ];

  return <div className="space-y-5">
    <PageHeader compact eyebrow="LỊCH LÀM VIỆC PT" title={`Lịch và yêu cầu PT tuần ${formatOperationWeekRange(operationWeek)}`} actions={<span className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#e1d7d2] bg-white px-4 text-[12px] font-bold text-[#65585d]"><CalendarDays size={16} /> {formatOperationWeekRange(operationWeek)}</span>} />

    <Surface className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
        <div><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">CẦN ADMIN XỬ LÝ</p><h3 className="mt-1 text-lg font-extrabold">{pendingChanges.length} yêu cầu đổi loại PT / xin nghỉ</h3></div>
        <input className="h-10 min-w-[320px] rounded-xl border border-[#e2d7d2] bg-white px-3 text-xs outline-none focus:border-brand-400" value={changeReason} onChange={(event) => setChangeReason(event.target.value)} aria-label="Lý do xử lý yêu cầu PT" />
      </div>
      {coachChangeRequests.length ? <div className="grid gap-3 bg-[#faf7f5]/70 p-4 md:grid-cols-2 xl:grid-cols-3">{coachChangeRequests.map((item) => <article className="rounded-2xl border border-[#eadfd9] bg-white p-4 shadow-[0_8px_22px_rgba(52,34,40,.04)]" key={item.id}>
        <div className="flex items-start justify-between gap-3">
          <div><p className="text-[9px] font-extrabold tracking-[.15em] text-brand-500">{item.type === 'EMPLOYMENT_TYPE' ? 'ĐỔI LOẠI PT' : 'XIN NGHỈ CA'}</p><strong className="mt-1 block text-sm">PT {item.coachName}</strong></div>
          <StatusBadge tone={item.status === 'APPROVED' ? 'success' : item.status === 'REJECTED' ? 'warning' : 'berry'}>{requestStatusLabel(item.status)}</StatusBadge>
        </div>
        <div className="mt-4 rounded-xl bg-[#faf7f5] p-3">
          {item.type === 'EMPLOYMENT_TYPE' ? <><p className="text-[11px] font-bold text-[#8d8085]">Loại PT muốn chuyển</p><p className="mt-1 text-lg font-extrabold">{item.targetEmploymentType === 'FULL_TIME' ? 'Full-time' : 'Part-time'}</p></> : <><p className="text-[11px] font-bold text-[#8d8085]">Thời gian xin nghỉ</p><p className="mt-1 text-lg font-extrabold">{formatLeaveTime(item.startsAt)}–{formatLeaveTime(item.endsAt)}</p><p className="mt-1 text-xs font-semibold text-[#70646a]">{formatLeaveDate(item.startsAt)}</p></>}
        </div>
        <div className="mt-3 min-h-[58px] rounded-xl border border-[#eee3de] p-3"><p className="text-[10px] font-extrabold tracking-[.12em] text-[#9a8b90]">LÝ DO PT</p><p className="mt-1 text-xs font-semibold text-[#3b3035]">{item.reason}</p></div>
        {item.affectedSessions?.length ? <div className="mt-3 rounded-2xl border border-[#f1d3ca] bg-[#fff8f5] p-3">
          <div className="flex items-center justify-between gap-2"><strong className="text-[12px] text-[#9a3f32]">Lớp bị ảnh hưởng</strong><StatusBadge tone="warning">{item.affectedSessions.length} lớp</StatusBadge></div>
          <div className="mt-3 space-y-3">{item.affectedSessions.map((session) => {
            const candidates = eligibleReplacementCoaches(item.coachId, session.startsAt);
            const selectedCoachId = replacementBySession[session.id] ?? '';
            return <div className="rounded-xl bg-white p-3" key={session.id}>
              <div className="flex items-start justify-between gap-2"><div><strong className="text-[12px]">{formatLeaveTime(session.startsAt)}–{formatLeaveTime(session.endsAt)} · {session.planCode}</strong><p className="mt-1 text-[10px] text-[#8d8085]">{session.bookings.length}/{session.capacity} khách · {session.status}</p></div></div>
              <div className="mt-2 flex flex-wrap gap-1.5">{session.bookings.map((booking) => <span className="rounded-full bg-[#faf0f4] px-2 py-1 text-[10px] font-bold text-brand-600" key={booking.id}>{booking.customerName}</span>)}</div>
              <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto]">
                <Select className="!mt-0" value={selectedCoachId} onChange={(event) => setReplacementBySession((current) => ({ ...current, [session.id]: event.target.value }))}>
                  <option value="">Chọn PT thay thế</option>
                  {candidates.map((coach) => <option value={coach.id} key={coach.id}>{coach.name}</option>)}
                </Select>
                <Button variant="secondary" className="!min-h-10 !px-3" disabled={!selectedCoachId || Boolean(processingRequest)} onClick={() => void reassignClassCoach(session.id, selectedCoachId, session.scheduleWeekId)}>Đổi PT</Button>
              </div>
              {!candidates.length ? <p className="mt-2 text-[10px] font-semibold text-[#a04d3d]">Chưa có PT phù hợp. Hãy dời lịch hoặc tạo phương án khác ở màn Lịch và booking, hoặc từ chối yêu cầu nghỉ.</p> : null}
            </div>;
          })}</div>
        </div> : null}
        {item.reviewReason ? <p className="mt-3 text-[11px] font-semibold text-[#8d8085]">Admin: {item.reviewReason}</p> : null}
        {item.status === 'PENDING' && item.affectedSessions?.length ? <p className="mt-3 rounded-xl bg-[#fff8f5] px-3 py-2 text-[11px] font-bold text-[#a04d3d]">Cần xử lý hết lớp bị ảnh hưởng trước khi duyệt nghỉ.</p> : null}
        {item.status === 'PENDING' ? <div className="mt-4 grid grid-cols-2 gap-2"><Button variant="secondary" className="!min-h-10 !px-3" disabled={Boolean(processingRequest)} loading={processingRequest === `${item.id}:REJECTED`} loadingText="Đang từ chối…" onClick={() => void reviewRequest(item.id, 'REJECTED')}><X size={14} /> Từ chối</Button><Button className="!min-h-10 !px-3" disabled={Boolean(processingRequest) || Boolean(item.affectedSessions?.length)} loading={processingRequest === `${item.id}:APPROVED`} loadingText="Đang duyệt…" onClick={() => void reviewRequest(item.id, 'APPROVED')}><Check size={14} /> Duyệt</Button></div> : null}
      </article>)}</div> : <EmptyState title="Chưa có yêu cầu thay đổi" description="Yêu cầu đổi loại PT hoặc xin nghỉ từ mobile sẽ xuất hiện tại đây." />}
    </Surface>

    <Surface className="overflow-hidden">
      <div className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e9f5ef] text-emerald-700"><UsersRound size={18} /></span>
          <div><div className="flex flex-wrap items-center gap-2"><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">FULL-TIME · TỰ ĐỘNG</p><StatusBadge tone="success">{fullTimeCoaches.length} PT</StatusBadge></div><h3 className="mt-1 text-[16px] font-extrabold">Mặc định khả dụng {openingHoursLabel}</h3></div>
        </div>
        <div className="flex flex-wrap items-center gap-3 lg:justify-end">
          <div className="flex -space-x-2">{fullTimeCoaches.slice(0, 4).map((coach) => <span className="grid size-9 place-items-center rounded-xl border-2 border-white bg-[#f1f8f5] text-[10px] font-extrabold text-emerald-700 shadow-sm" title={`PT ${coach.name}`} key={coach.id}>{coach.name.split(' ').map((word) => word[0]).slice(-2).join('')}</span>)}{fullTimeCoaches.length > 4 && <span className="grid size-9 place-items-center rounded-xl border-2 border-white bg-[#2b2025] text-[9px] font-extrabold text-white">+{fullTimeCoaches.length - 4}</span>}</div>
          <p className="max-w-[260px] truncate text-[11px] font-semibold text-[#71656a]">{fullTimeCoaches.slice(0, 3).map((coach) => coach.name).join(' · ')}{fullTimeCoaches.length > 3 ? ` · +${fullTimeCoaches.length - 3}` : ''}</p>
          <Button variant="ghost" className="!px-3" onClick={() => setShowFullTime((value) => !value)}>{showFullTime ? <ChevronUp size={15} /> : <ChevronDown size={15} />}{showFullTime ? 'Thu gọn' : 'Xem danh sách'}</Button>
        </div>
      </div>
      {showFullTime && <div className="grid gap-2 border-t border-[#e5ebe8] bg-[#f7fbf9] p-4 sm:grid-cols-2 xl:grid-cols-3">{fullTimeCoaches.map((coach) => <div className="flex min-w-0 items-center gap-3 rounded-xl border border-[#d6e8df] bg-white p-3" key={coach.id}><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#edf7f2] text-[10px] font-extrabold text-emerald-700">{coach.name.split(' ').map((word) => word[0]).slice(-2).join('')}</span><div className="min-w-0 flex-1"><strong className="block truncate text-[12px]">PT {coach.name}</strong><p className="mt-0.5 text-[10px] text-[#71857d]">{timeSlots.length} khung/ngày · tối đa {coach.maxSlotsPerDay} lớp</p></div><StatusBadge tone="success">Có ca</StatusBadge></div>)}</div>}
    </Surface>

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, icon: Icon, tone }) => <Surface className="flex items-center gap-4 p-4" key={label}><span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tone}`}><Icon size={18} /></span><span><strong className="block text-2xl leading-none">{value}</strong><small className="mt-1.5 block text-[11px] text-[#897c81]">{label}</small></span></Surface>)}</section>

    <Surface className="overflow-hidden">
      <div className="grid gap-3 border-b border-[#e9dfda] bg-white/70 p-4 md:grid-cols-[minmax(230px,1fr)_190px_auto] md:items-center">
        <SearchInput value={search} onChange={(event) => setSearch(event.target.value)} onClear={() => setSearch('')} placeholder="Tìm theo tên hoặc mã PT..." />
        <Select className="!mt-0" value={dateFilter} onChange={(event) => setDateFilter(event.target.value as DateFilter)}><option value="ALL">Cả tuần</option>{operationWeek.map((day) => <option value={day.date} key={day.date}>{day.name} · {day.label}</option>)}</Select>
        <div className="flex items-center justify-between gap-2 md:justify-end"><span className="inline-flex items-center gap-2 rounded-xl bg-[#f5efec] px-3 py-2 text-[11px] font-bold text-[#76696e]"><SlidersHorizontal size={14} /> {groups.length} PT</span>{(search || dateFilter !== 'ALL') && <Button variant="ghost" className="!min-h-9 !px-2.5" onClick={resetFilters}>Xóa lọc</Button>}</div>
      </div>

      <div className="space-y-3 bg-[#faf7f5]/70 p-4 md:p-5">{groups.map(({ coach, allRequests, visibleRequests }) => {
        const submittedAt = allRequests[0]?.submittedAt ?? '—';
        const dayCount = new Set(allRequests.map((item) => item.date)).size;
        return <article className="overflow-hidden rounded-2xl border border-[#e5dad5] bg-white shadow-[0_6px_18px_rgba(52,34,40,.035)]" key={coach.id}>
          <header className="flex flex-col gap-4 border-b border-[#eee5e1] px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex min-w-0 items-center gap-4"><span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#251c21] text-[11px] font-extrabold text-white">{coach.code.replace('PT', '')}</span><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-extrabold">PT {coach.name}</h3><StatusBadge tone={coach.employment === 'FULL_TIME' ? 'berry' : 'neutral'}>{coach.employment === 'FULL_TIME' ? 'Full-time' : 'Part-time'}</StatusBadge></div><p className="mt-1 text-[11px] text-[#8d8085]">Gửi {submittedAt} · {allRequests.length} ca trong {dayCount} ngày</p></div></div>
            <span className="inline-flex items-center gap-2 text-[11px] font-bold text-emerald-700"><Check size={15} /> Đã đồng bộ Backend</span>
          </header>
          <div className="space-y-3 p-4">{operationWeek.map((day) => { const dayRequests = visibleRequests.filter((item) => item.date === day.date); if (!dayRequests.length) return null; return <section className="grid gap-3 rounded-xl bg-[#faf7f5] p-3 lg:grid-cols-[105px_1fr]" key={day.date}><div><span className="text-[10px] font-extrabold tracking-[.12em] text-brand-500">{day.short}</span><strong className="mt-1 block text-sm">{day.label}</strong><small className="text-[10px] text-[#8d8085]">{dayRequests.length} ca</small></div><div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{dayRequests.map((item) => <div className="rounded-xl border border-[#d5e9df] bg-[#f2f9f6] p-3" key={item.id}><div className="flex items-start justify-between gap-2"><span className="inline-flex items-center gap-2 text-[13px] font-extrabold"><Clock3 size={15} /> {item.startTime}–{endTime(item.startTime)}</span><StatusBadge tone="success">Khả dụng</StatusBadge></div></div>)}</div></section> })}</div>
        </article>;
      })}{groups.length === 0 && <div className="rounded-2xl bg-white"><EmptyState title="Không có phiếu phù hợp" description="Thử đổi từ khóa hoặc trạng thái lọc." /></div>}</div>
    </Surface>
  </div>;
}
