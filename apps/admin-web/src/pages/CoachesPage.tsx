import * as Dialog from '@radix-ui/react-dialog';
import { BriefcaseBusiness, CalendarClock, CalendarRange, CheckCircle2, Clock3, Pencil, Phone, ShieldCheck, UserRoundCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/FormField';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import { buildTimeSlots, formatOpeningHours, packageMeta } from '../types/admin';
import { formatOperationDate } from '../utils/week';

const requestTone = (status: 'PENDING' | 'APPROVED' | 'REJECTED') => status === 'APPROVED' ? 'success' : status === 'PENDING' ? 'warning' : 'neutral';
const requestLabel = (status: 'PENDING' | 'APPROVED' | 'REJECTED') => status === 'APPROVED' ? 'Đã duyệt' : status === 'PENDING' ? 'Chờ duyệt' : 'Từ chối';

export function CoachesPage() {
  const { coaches, scheduleRequests, assignments, bookings, operationWeek, settings, addCoach, updateCoach } = useAdminStore();
  const [searchParams] = useSearchParams();
  const [selectedCoachId, setSelectedCoachId] = useState<string | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [coachName, setCoachName] = useState('');
  const [coachPhone, setCoachPhone] = useState('');
  const [coachEmployment, setCoachEmployment] = useState<'FULL_TIME' | 'PART_TIME'>('PART_TIME');
  const [creating, setCreating] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editEmployment, setEditEmployment] = useState<'FULL_TIME' | 'PART_TIME'>('PART_TIME');
  const [editStatus, setEditStatus] = useState<'ACTIVE' | 'LOCKED'>('ACTIVE');
  const [updating, setUpdating] = useState(false);
  useEffect(() => {
    const coachId = searchParams.get('coach');
    if (coachId && coaches.some((item) => item.id === coachId)) setSelectedCoachId(coachId);
  }, [coaches, searchParams]);
  const selectedCoach = coaches.find((item) => item.id === selectedCoachId);
  const timeSlots = buildTimeSlots(settings.openHour, settings.closeHour);
  const openingHoursLabel = formatOpeningHours(settings.openHour, settings.closeHour);
  const selectedRequests = scheduleRequests.filter((item) => item.coachId === selectedCoachId).sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  const selectedAssignments = assignments.filter((item) => item.coachId === selectedCoachId).sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  const approvedCount = selectedRequests.filter((item) => item.status === 'APPROVED').length;
  const pendingCount = selectedRequests.filter((item) => item.status === 'PENDING').length;
  const selectedIsFullTime = selectedCoach?.employment === 'FULL_TIME';
  const availableCount = selectedIsFullTime ? timeSlots.length * operationWeek.length : approvedCount;
  const loadCapacity = selectedIsFullTime ? (selectedCoach?.maxSlotsPerDay ?? 0) * operationWeek.length : approvedCount;
  const loadRate = loadCapacity ? Math.round((selectedAssignments.length / loadCapacity) * 100) : 0;

  const submitCoach = async () => {
    if (coachName.trim().length < 2 || coachPhone.replace(/\D/g, '').length < 9) return;
    setCreating(true);
    const created = await addCoach({ name: coachName.trim(), phone: coachPhone.trim(), employment: coachEmployment });
    setCreating(false);
    if (created) {
      setCreateOpen(false);
      setCoachName('');
      setCoachPhone('');
      setCoachEmployment('PART_TIME');
    }
  };

  const openEditCoach = () => {
    if (!selectedCoach) return;
    setEditName(selectedCoach.name);
    setEditEmployment(selectedCoach.employment);
    setEditStatus(selectedCoach.status);
    setEditOpen(true);
  };

  const submitCoachUpdate = async () => {
    if (!selectedCoach || editName.trim().length < 2) return;
    setUpdating(true);
    const updated = await updateCoach(selectedCoach.id, {
      name: editName.trim(),
      employment: editEmployment,
      status: editStatus,
    });
    setUpdating(false);
    if (updated) setEditOpen(false);
  };

  return <div className="space-y-6"><PageHeader eyebrow="ĐỘI NGŨ PT" title="Quản lý huấn luyện viên" actions={<Button onClick={() => setCreateOpen(true)}><ShieldCheck size={17} /> Tạo hồ sơ PT</Button>} />
    <div className="grid gap-4 lg:grid-cols-2">{coaches.map((coach) => { const approved = scheduleRequests.filter((item) => item.coachId === coach.id && item.status === 'APPROVED').length; const assigned = assignments.filter((item) => item.coachId === coach.id).length; const fullTime = coach.employment === 'FULL_TIME'; return <Surface className="p-5" key={coach.id}><div className="flex items-start gap-4"><span className="grid size-12 place-items-center rounded-2xl bg-brand-100 font-bold text-brand-500">{coach.name.split(' ').map((word) => word[0]).slice(-2).join('')}</span><div className="flex-1"><div className="flex items-center gap-2"><h3 className="text-lg font-bold">PT {coach.name}</h3><StatusBadge tone={coach.status === 'ACTIVE' ? 'success' : 'neutral'}>{coach.status}</StatusBadge></div><p className="mt-1 text-sm text-[#887b80]">{coach.code} · {coach.phone}</p></div><StatusBadge tone="berry">{fullTime ? 'Full-time' : 'Part-time'}</StatusBadge></div><div className="mt-5 grid grid-cols-3 gap-2 border-t pt-4 text-center"><div><strong className="block text-xl">{fullTime ? timeSlots.length : approved}</strong><small className="text-[#8b7e83]">{fullTime ? 'khung/ngày' : 'ca đã duyệt'}</small></div><div><strong className="block text-xl">{assigned}</strong><small className="text-[#8b7e83]">ca đã xếp</small></div><div><strong className="block text-xl">{coach.maxSlotsPerDay}</strong><small className="text-[#8b7e83]">tối đa/ngày</small></div></div>{fullTime ? <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-center text-[10px] font-bold text-emerald-700">Tự động có ca {openingHoursLabel} · không cần duyệt</p> : null}<Button variant="secondary" className="mt-4 w-full" onClick={() => setSelectedCoachId(coach.id)}><CalendarRange size={16} /> Xem lịch & lịch sử ca</Button></Surface> })}</div>

    <Dialog.Root open={createOpen} onOpenChange={setCreateOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(480px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-[#e5dad5] bg-white p-6 shadow-2xl focus:outline-none">
          <Dialog.Close aria-label="Đóng" className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl text-[#83767b] transition hover:bg-[#f5efec]"><X size={18} /></Dialog.Close>
          <p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">TÀI KHOẢN PT</p>
          <Dialog.Title className="mt-2 text-2xl font-extrabold">Tạo hồ sơ huấn luyện viên</Dialog.Title>
          <Dialog.Description className="mt-2 text-[12px] leading-5 text-[#817479]">PT đăng nhập lần đầu bằng số điện thoại, sau đó bắt buộc tạo mật khẩu riêng.</Dialog.Description>
          <div className="mt-6 grid gap-4">
            <Field label="Họ tên" error={coachName.length > 0 && coachName.trim().length < 2 ? 'Tên phải có ít nhất 2 ký tự' : undefined}><Input autoFocus value={coachName} onChange={(event) => setCoachName(event.target.value)} placeholder="Nguyễn Ngọc Lan" /></Field>
            <Field label="Số điện thoại" error={coachPhone.length > 0 && coachPhone.replace(/\D/g, '').length < 9 ? 'Số điện thoại chưa hợp lệ' : undefined}><Input inputMode="tel" value={coachPhone} onChange={(event) => setCoachPhone(event.target.value)} placeholder="090 123 4567" /></Field>
            <Field label="Loại nhân sự"><Select value={coachEmployment} onChange={(event) => setCoachEmployment(event.target.value as 'FULL_TIME' | 'PART_TIME')}><option value="PART_TIME">Part-time · tự đăng ký ca</option><option value="FULL_TIME">Full-time · khả dụng {openingHoursLabel}</option></Select></Field>
          </div>
          <div className="mt-6 flex justify-end gap-2"><Dialog.Close asChild><Button variant="secondary">Hủy</Button></Dialog.Close><Button disabled={creating || coachName.trim().length < 2 || coachPhone.replace(/\D/g, '').length < 9} onClick={() => void submitCoach()}>{creating ? 'Đang tạo...' : 'Tạo tài khoản PT'}</Button></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    <Dialog.Root open={Boolean(selectedCoach)} onOpenChange={(open) => { if (!open) setSelectedCoachId(null); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" />
        <Dialog.Content className="fixed right-0 top-0 z-50 h-full w-[min(720px,100%)] overflow-y-auto bg-[#f8f4f2] shadow-[-22px_0_55px_rgba(35,24,29,.18)] focus:outline-none">
          {selectedCoach ? <>
            <header className="sticky top-0 z-10 border-b border-[#e6dad5] bg-[#f8f4f2]/92 px-5 py-5 backdrop-blur-xl md:px-7"><div className="flex items-start gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-100 font-extrabold text-brand-500">{selectedCoach.name.split(' ').map((word) => word[0]).slice(-2).join('')}</span><div className="min-w-0 flex-1"><p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">HỒ SƠ & LỊCH LÀM VIỆC</p><Dialog.Title className="mt-1 text-2xl font-extrabold">PT {selectedCoach.name}</Dialog.Title><Dialog.Description className="mt-1 text-[12px] text-[#887b80]">Theo dõi ca đăng ký, ca được duyệt và lớp đã phân trong tuần.</Dialog.Description></div><Button variant="secondary" className="shrink-0" onClick={openEditCoach}><Pencil size={15} /> Sửa</Button><Dialog.Close aria-label="Đóng chi tiết PT" className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#dfd4cf] bg-white text-[#75686d] shadow-sm transition hover:bg-brand-50 hover:text-brand-500"><X size={18} /></Dialog.Close></div></header>

            <main className="space-y-4 p-5 md:p-7">
              <Surface className="overflow-hidden"><div className="grid gap-px bg-[#eadfda] sm:grid-cols-3"><div className="bg-white p-4"><Phone size={15} className="text-brand-500" /><small className="mt-3 block text-[#93868b]">Liên hệ</small><strong className="mt-1 block text-[13px]">{selectedCoach.phone}</strong></div><div className="bg-white p-4"><BriefcaseBusiness size={15} className="text-brand-500" /><small className="mt-3 block text-[#93868b]">Loại nhân sự</small><strong className="mt-1 block text-[13px]">{selectedCoach.employment === 'FULL_TIME' ? 'Full-time' : 'Part-time'}</strong></div><div className="bg-white p-4"><UserRoundCheck size={15} className="text-brand-500" /><small className="mt-3 block text-[#93868b]">Giới hạn tải</small><strong className="mt-1 block text-[13px]">{selectedCoach.maxSlotsPerDay} lớp/ngày</strong></div></div></Surface>

              <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[{ label: selectedIsFullTime ? 'Khung khả dụng/tuần' : 'Ca đã duyệt', value: availableCount }, { label: 'Lớp đã phân', value: selectedAssignments.length }, { label: selectedIsFullTime ? 'Giờ làm mặc định' : 'Ca chờ duyệt', value: selectedIsFullTime ? openingHoursLabel : pendingCount }, { label: 'Tỷ lệ tải', value: `${loadRate}%` }].map((item) => <div className="rounded-2xl border bg-white p-4" key={item.label}><strong className="text-2xl tracking-[-.04em]">{item.value}</strong><small className="mt-1 block text-[10px] text-[#8d8085]">{item.label}</small></div>)}</section>

              <Surface className="overflow-hidden"><div className="flex items-center justify-between border-b px-5 py-4"><div><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">LỚP ĐƯỢC PHÂN</p><h3 className="mt-1 font-extrabold">Lịch phụ trách trong tuần</h3></div><StatusBadge tone={selectedAssignments.length ? 'success' : 'neutral'}>{selectedAssignments.length} lớp</StatusBadge></div><div className="divide-y">{selectedAssignments.length ? selectedAssignments.map((assignment) => { const customerCount = bookings.filter((booking) => booking.date === assignment.date && booking.startTime === assignment.startTime && booking.packageType === assignment.packageType && booking.assignedCoachId === assignment.coachId && booking.status !== 'CANCELLED').length; return <div className="grid gap-3 px-5 py-4 sm:grid-cols-[1.1fr_.8fr_auto] sm:items-center" key={assignment.id}><div><strong className="text-[12px]">{formatOperationDate(assignment.date)}</strong><p className="mt-1 text-[11px] text-[#8b7e83]">{assignment.startTime}–{String(Number(assignment.startTime.slice(0, 2)) + 1).padStart(2, '0')}:00</p></div><div><strong className="text-[12px]">{packageMeta[assignment.packageType].shortName}</strong><p className="mt-1 text-[11px] text-[#8b7e83]">{customerCount}/{assignment.capacity} khách</p></div><StatusBadge tone={customerCount >= assignment.capacity ? 'berry' : 'success'}>{customerCount >= assignment.capacity ? 'Đã đủ' : 'Còn chỗ'}</StatusBadge></div> }) : <div className="px-5 py-10 text-center"><CalendarClock className="mx-auto text-[#c5b8bd]" size={28} /><strong className="mt-3 block text-sm">Chưa có lớp được phân</strong><p className="mt-1 text-xs text-[#95898d]">PT có ca duyệt nhưng chưa được điều phối vào lớp.</p></div>}</div></Surface>

              {selectedIsFullTime ? <Surface className="overflow-hidden"><div className="flex items-center justify-between border-b px-5 py-4"><div><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">LỊCH FULL-TIME</p><h3 className="mt-1 font-extrabold">{openingHoursLabel} · Thứ Hai–Chủ Nhật</h3></div><StatusBadge tone="success">Tự động</StatusBadge></div><div className="grid gap-3 p-5 sm:grid-cols-2"><div className="rounded-xl bg-[#f1f8f5] p-4"><strong className="text-xl text-emerald-800">{timeSlots.length}</strong><small className="ml-2 text-[#71857d]">khung khả dụng/ngày</small></div><div className="rounded-xl bg-[#f7f2f0] p-4"><strong className="text-xl">{selectedCoach.maxSlotsPerDay}</strong><small className="ml-2 text-[#817479]">lớp tối đa/ngày</small></div></div></Surface> : <Surface className="overflow-hidden"><div className="flex items-center justify-between border-b px-5 py-4"><div><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">LỊCH SỬ CA</p><h3 className="mt-1 font-extrabold">Yêu cầu đăng ký làm việc</h3></div><StatusBadge tone="neutral">{selectedRequests.length} yêu cầu</StatusBadge></div><div className="divide-y">{selectedRequests.length ? selectedRequests.map((request) => <div className="flex items-center gap-3 px-5 py-3.5" key={request.id}><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-[#faf4f5] text-brand-500"><Clock3 size={16} /></span><div className="min-w-0 flex-1"><strong className="block text-[12px]">{formatOperationDate(request.date)} · {request.startTime}</strong><p className="mt-1 truncate text-[10px] text-[#92858a]">Gửi lúc {request.submittedAt}{request.rejectReason ? ` · ${request.rejectReason}` : ''}</p></div><StatusBadge tone={requestTone(request.status)}>{requestLabel(request.status)}</StatusBadge></div>) : <div className="p-8 text-center text-sm text-[#95898d]">Chưa có lịch sử đăng ký ca.</div>}</div></Surface>}

              <div className="flex items-start gap-3 rounded-2xl border border-[#cfe5da] bg-[#edf7f2] p-4"><CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-700" /><div><strong className="text-[12px] text-emerald-900">Quy tắc điều phối đang áp dụng</strong><p className="mt-1 text-[11px] leading-5 text-[#668078]">{selectedIsFullTime ? 'PT Full-time tự khả dụng trong toàn bộ giờ mở cửa, không cần gửi lịch.' : 'PT Part-time chỉ được phân vào ca đã đăng ký và được Admin duyệt.'} Hệ thống vẫn chặn trùng giờ và không cho vượt quá {selectedCoach.maxSlotsPerDay} lớp/ngày.</p></div></div>
            </main>
          </> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>

    <Dialog.Root open={editOpen} onOpenChange={setEditOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-ink/45 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[min(480px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-[#e5dad5] bg-white p-6 shadow-2xl focus:outline-none">
          <Dialog.Close aria-label="Đóng" className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl text-[#83767b] transition hover:bg-[#f5efec]"><X size={18} /></Dialog.Close>
          <p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">QUẢN LÝ PT</p>
          <Dialog.Title className="mt-2 text-2xl font-extrabold">Cập nhật hồ sơ</Dialog.Title>
          <Dialog.Description className="mt-2 text-[12px] leading-5 text-[#817479]">Loại nhân sự quyết định cách hệ thống tính ca khả dụng. Khóa tài khoản sẽ loại PT khỏi điều phối mới.</Dialog.Description>
          <div className="mt-6 grid gap-4">
            <Field label="Họ tên" error={editName.length > 0 && editName.trim().length < 2 ? 'Tên phải có ít nhất 2 ký tự' : undefined}><Input autoFocus value={editName} onChange={(event) => setEditName(event.target.value)} /></Field>
            <Field label="Loại nhân sự"><Select value={editEmployment} onChange={(event) => setEditEmployment(event.target.value as 'FULL_TIME' | 'PART_TIME')}><option value="PART_TIME">Part-time · tự đăng ký ca trong thời hạn</option><option value="FULL_TIME">Full-time · khả dụng 05:00–22:00</option></Select></Field>
            <Field label="Trạng thái tài khoản"><Select value={editStatus} onChange={(event) => setEditStatus(event.target.value as 'ACTIVE' | 'LOCKED')}><option value="ACTIVE">Đang hoạt động</option><option value="LOCKED">Khóa khỏi điều phối</option></Select></Field>
          </div>
          <div className="mt-6 flex justify-end gap-2"><Dialog.Close asChild><Button variant="secondary">Hủy</Button></Dialog.Close><Button disabled={updating || editName.trim().length < 2} onClick={() => void submitCoachUpdate()}>{updating ? 'Đang lưu...' : 'Lưu thay đổi'}</Button></div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  </div>;
}
