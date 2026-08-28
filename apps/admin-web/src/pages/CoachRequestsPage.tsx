import { Check, Clock3, X } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';

const formatLeaveDate = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }) : 'Chưa có ngày';
const formatLeaveTime = (value?: string | null) => value ? new Date(value).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }) : '--:--';
const requestStatusLabel = (status: string) => ({ PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' }[status] ?? status);
const overlaps = (startA?: string | null, endA?: string | null, startB?: string | null, endB?: string | null) =>
  Boolean(startA && endA && startB && endB && new Date(startA) < new Date(endB) && new Date(endA) > new Date(startB));

export function CoachRequestsPage() {
  const { coachChangeRequests, coaches, scheduleRequests, reviewCoachChangeRequest, reassignClassCoach } = useAdminStore();
  const [changeReason, setChangeReason] = useState('Đã kiểm tra nhu cầu vận hành và lịch lớp');
  const [processingRequest, setProcessingRequest] = useState<string | null>(null);
  const [replacementBySession, setReplacementBySession] = useState<Record<string, string>>({});
  const pendingChanges = coachChangeRequests.filter((item) => item.status === 'PENDING');

  const reviewRequest = async (id: string, decision: 'APPROVED' | 'REJECTED') => {
    if (processingRequest) return;
    setProcessingRequest(`${id}:${decision}`);
    try {
      await reviewCoachChangeRequest(id, decision, changeReason);
    } finally {
      setProcessingRequest(null);
    }
  };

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

  return <div className="space-y-5">
    <PageHeader compact eyebrow="QUẢN LÝ ĐƠN" title="Đơn đổi loại PT / xin nghỉ" description="Tách riêng các đơn cần Admin xử lý khỏi màn lịch PT đăng ký." />

    <Surface className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b p-4 lg:flex-row lg:items-center lg:justify-between">
        <div><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">CẦN ADMIN XỬ LÝ</p><h3 className="mt-1 text-lg font-extrabold">{pendingChanges.length} yêu cầu đổi loại PT / xin nghỉ</h3></div>
        <input className="h-10 min-w-[320px] rounded-xl border border-[#e2d7d2] bg-white px-3 text-xs outline-none focus:border-brand-400" value={changeReason} onChange={(event) => setChangeReason(event.target.value)} aria-label="Lý do xử lý yêu cầu PT" />
      </div>
      {coachChangeRequests.length ? <div className="grid gap-3 bg-[#faf7f5]/70 p-4 md:grid-cols-2 xl:grid-cols-3">{coachChangeRequests.map((item) => {
        const leaveAlreadyApproved = item.type === 'LEAVE' && item.status === 'PENDING' && coachChangeRequests.some((entry) =>
          entry.id !== item.id
          && entry.coachId === item.coachId
          && entry.type === 'LEAVE'
          && entry.status === 'APPROVED'
          && overlaps(item.startsAt, item.endsAt, entry.startsAt, entry.endsAt));
        return <article className="rounded-2xl border border-[#eadfd9] bg-white p-4 shadow-[0_8px_22px_rgba(52,34,40,.04)]" key={item.id}>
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
        {leaveAlreadyApproved ? <p className="mt-3 rounded-xl bg-[#fff0eb] px-3 py-2 text-[11px] font-bold text-[#a04d3d]">Khoảng nghỉ này bị trùng với một đơn đã duyệt. Hãy từ chối đơn này hoặc yêu cầu PT chọn khung giờ khác.</p> : null}
        {item.status === 'PENDING' && item.affectedSessions?.length ? <p className="mt-3 rounded-xl bg-[#fff8f5] px-3 py-2 text-[11px] font-bold text-[#a04d3d]">Cần xử lý hết lớp bị ảnh hưởng trước khi duyệt nghỉ.</p> : null}
        {item.status === 'PENDING' ? <div className="mt-4 grid grid-cols-2 gap-2"><Button variant="secondary" className="!min-h-10 !px-3" disabled={Boolean(processingRequest)} loading={processingRequest === `${item.id}:REJECTED`} loadingText="Đang từ chối…" onClick={() => void reviewRequest(item.id, 'REJECTED')}><X size={14} /> Từ chối</Button><Button className="!min-h-10 !px-3" disabled={Boolean(processingRequest) || Boolean(item.affectedSessions?.length) || leaveAlreadyApproved} loading={processingRequest === `${item.id}:APPROVED`} loadingText="Đang duyệt…" onClick={() => void reviewRequest(item.id, 'APPROVED')}><Check size={14} /> Duyệt</Button></div> : null}
      </article>;
      })}</div> : <EmptyState title="Chưa có yêu cầu thay đổi" description="Yêu cầu đổi loại PT hoặc xin nghỉ từ mobile sẽ xuất hiện tại đây." />}
    </Surface>

    <section className="grid gap-3 sm:grid-cols-3">
      <Surface className="flex items-center gap-4 p-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500"><Clock3 size={18} /></span><span><strong className="block text-2xl leading-none">{coachChangeRequests.length}</strong><small className="mt-1.5 block text-[11px] text-[#897c81]">Tổng số đơn</small></span></Surface>
      <Surface className="flex items-center gap-4 p-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#fff0eb] text-[#a85140]"><X size={18} /></span><span><strong className="block text-2xl leading-none">{coachChangeRequests.filter((item) => item.status === 'REJECTED').length}</strong><small className="mt-1.5 block text-[11px] text-[#897c81]">Đã từ chối</small></span></Surface>
      <Surface className="flex items-center gap-4 p-4"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#e8f4ee] text-emerald-700"><Check size={18} /></span><span><strong className="block text-2xl leading-none">{coachChangeRequests.filter((item) => item.status === 'APPROVED').length}</strong><small className="mt-1.5 block text-[11px] text-[#897c81]">Đã duyệt</small></span></Surface>
    </section>
  </div>;
}
