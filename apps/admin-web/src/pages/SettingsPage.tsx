import * as Dialog from '@radix-ui/react-dialog';
import { Building2, CalendarClock, Clock3, LogOut, ServerCog, ShieldCheck, UserCog, UserRoundCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Field, Input, Select } from '../components/ui/FormField';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { apiErrorMessage, backend, saveSession } from '../services/api';
import { useAdminStore } from '../store/AdminStore';

const hourOptions = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);
const normalizeHour = (value: string) => {
  const match = value.match(/^(\d{1,2}):/);
  if (!match) return '';
  const hour = Number(match[1]);
  return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? `${String(hour).padStart(2, '0')}:00` : '';
};
const hourNumber = (value: string) => {
  const normalized = normalizeHour(value);
  return normalized ? Number(normalized.slice(0, 2)) : Number.NaN;
};
const nextHour = (value: string) => `${String(Math.min(hourNumber(value) + 1, 23)).padStart(2, '0')}:00`;
const previousHour = (value: string) => `${String(Math.max(hourNumber(value) - 1, 0)).padStart(2, '0')}:00`;

export function SettingsPage() {
  const { settings, updateOperationSettings } = useAdminStore();
  const [branches, setBranches] = useState<Array<{ id: string; code: string; name: string; status: string }>>([]);
  const [branchOpen, setBranchOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [branchForm, setBranchForm] = useState({ code: '', name: '', address: '', phone: '' });
  const [accountRole, setAccountRole] = useState<'ADMIN' | 'RECEPTIONIST'>('RECEPTIONIST');
  const [adminPhone, setAdminPhone] = useState('');
  const [adminBranchIds, setAdminBranchIds] = useState<string[]>([]);
  const [permissions, setPermissions] = useState<Array<'MANAGE_BRANCHES' | 'MANAGE_ADMINS' | 'VIEW_ALL_BRANCHES'>>(['VIEW_ALL_BRANCHES']);
  const [loggingOutAll, setLoggingOutAll] = useState(false);
  const [publishForm, setPublishForm] = useState({
    openingStart: `${String(settings.openHour).padStart(2, '0')}:00`,
    openingEnd: `${String(settings.closeHour).padStart(2, '0')}:00`,
    publishAnytime: settings.publishAnytime,
    publishDayOffset: settings.publishDayOffset,
    publishStartTime: settings.publishStartTime ?? '18:00',
    publishEndTime: settings.publishEndTime ?? '22:00',
  });
  const [savingPublishWindow, setSavingPublishWindow] = useState(false);
  useEffect(() => {
    void backend.branches().then(setBranches).catch(() => setBranches([]));
  }, []);
  useEffect(() => {
    setPublishForm({
      openingStart: `${String(settings.openHour).padStart(2, '0')}:00`,
      openingEnd: `${String(settings.closeHour).padStart(2, '0')}:00`,
      publishAnytime: settings.publishAnytime,
      publishDayOffset: settings.publishDayOffset,
      publishStartTime: settings.publishStartTime ?? '18:00',
      publishEndTime: settings.publishEndTime ?? '22:00',
    });
  }, [settings.openHour, settings.closeHour, settings.publishAnytime, settings.publishDayOffset, settings.publishStartTime, settings.publishEndTime]);
  const createBranch = async () => {
    if (!branchForm.code.trim() || !branchForm.name.trim()) return;
    setBusy(true);
    try {
      const branch = await backend.createBranch({
        code: branchForm.code.trim().toUpperCase(),
        name: branchForm.name.trim(),
        address: branchForm.address.trim() || undefined,
        phone: branchForm.phone.trim() || undefined,
      });
      setBranches((items) => [...items, branch].sort((left, right) => left.name.localeCompare(right.name, 'vi')));
      setBranchForm({ code: '', name: '', address: '', phone: '' });
      setBranchOpen(false);
      toast.success('Đã tạo chi nhánh trên Backend');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const createAdmin = async () => {
    if (adminPhone.replace(/\D/g, '').length < 9 || !adminBranchIds.length || (accountRole === 'ADMIN' && !permissions.length)) return;
    setBusy(true);
    try {
      await backend.createAdmin({
        phone: adminPhone.trim(),
        role: accountRole,
        branchIds: adminBranchIds,
        permissions: accountRole === 'ADMIN' ? permissions : [],
      });
      setAdminPhone('');
      setAdminBranchIds([]);
      setAccountRole('RECEPTIONIST');
      setPermissions(['VIEW_ALL_BRANCHES']);
      setAdminOpen(false);
      toast.success(accountRole === 'ADMIN' ? 'Đã cấp tài khoản Admin trên Backend' : 'Đã cấp tài khoản Lễ tân trên Backend');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const logoutAllDevices = async () => {
    if (!window.confirm('Đăng xuất tài khoản Admin khỏi tất cả thiết bị? Bạn sẽ phải đăng nhập lại bằng mật khẩu.')) return;
    setLoggingOutAll(true);
    try {
      await backend.logoutAll();
      saveSession(null);
      window.location.assign('/');
    } catch (error) {
      toast.error(apiErrorMessage(error));
      setLoggingOutAll(false);
    }
  };
  const savePublishWindow = async () => {
    const openingStart = normalizeHour(publishForm.openingStart);
    const openingEnd = normalizeHour(publishForm.openingEnd);
    if (!openingStart || !openingEnd || openingStart >= openingEnd) {
      toast.error('Giờ mở cửa phải trước giờ đóng cửa');
      return;
    }
    if (!publishForm.publishAnytime && publishForm.publishStartTime >= publishForm.publishEndTime) {
      toast.error('Giờ bắt đầu phải trước giờ kết thúc');
      return;
    }
    setSavingPublishWindow(true);
    try {
      await updateOperationSettings({
        openingStart,
        openingEnd,
        publishAnytime: publishForm.publishAnytime,
        publishDayOffset: publishForm.publishAnytime ? null : publishForm.publishDayOffset,
        publishStartTime: publishForm.publishAnytime ? null : publishForm.publishStartTime,
        publishEndTime: publishForm.publishAnytime ? null : publishForm.publishEndTime,
      });
    } finally {
      setSavingPublishWindow(false);
    }
  };
  const selectedOpeningStart = normalizeHour(publishForm.openingStart) || '05:00';
  const selectedOpeningEnd = normalizeHour(publishForm.openingEnd) || '22:00';
  const openingStartHour = hourNumber(selectedOpeningStart);
  const openingEndHour = hourNumber(selectedOpeningEnd);
  const openingStartOptions = hourOptions.slice(0, -1).filter((time) => hourNumber(time) < openingEndHour);
  const openingEndOptions = hourOptions.slice(1).filter((time) => hourNumber(time) > openingStartHour);
  const openingHoursInvalid = !selectedOpeningStart || !selectedOpeningEnd || openingStartHour >= openingEndHour;
  const handleOpeningStartChange = (value: string) => {
    const openingStart = normalizeHour(value) || '05:00';
    setPublishForm((form) => {
      const currentEnd = normalizeHour(form.openingEnd) || '22:00';
      return {
        ...form,
        openingStart,
        openingEnd: hourNumber(openingStart) >= hourNumber(currentEnd) ? nextHour(openingStart) : currentEnd,
      };
    });
  };
  const handleOpeningEndChange = (value: string) => {
    const openingEnd = normalizeHour(value) || '22:00';
    setPublishForm((form) => {
      const currentStart = normalizeHour(form.openingStart) || '05:00';
      return {
        ...form,
        openingStart: hourNumber(currentStart) >= hourNumber(openingEnd) ? previousHour(openingEnd) : currentStart,
        openingEnd,
      };
    });
  };
  const publishDayLabel = (offset: number | null) => offset === -1 ? 'Chủ nhật trước tuần tập' : offset === 0 ? 'Thứ Hai tuần tập' : offset == null ? 'Bất cứ ngày nào' : `${Math.abs(offset)} ngày trước tuần tập`;
  const publishWindowLabel = settings.publishAnytime ? 'Bất cứ lúc nào' : `${settings.publishStartTime ?? '18:00'}–${settings.publishEndTime ?? '22:00'}`;
  const selectedPublishLabel = publishForm.publishAnytime
    ? 'Công bố bất cứ lúc nào'
    : `${publishDayLabel(publishForm.publishDayOffset)} · ${publishForm.publishStartTime}–${publishForm.publishEndTime}`;
  const savedPublishLabel = settings.publishAnytime
    ? 'Công bố bất cứ lúc nào'
    : `${publishDayLabel(settings.publishDayOffset)} · ${settings.publishStartTime ?? '18:00'}–${settings.publishEndTime ?? '22:00'}`;
  const items = [
    { label: 'Giờ hoạt động', value: `${String(settings.openHour).padStart(2, '0')}:00–${String(settings.closeHour).padStart(2, '0')}:00`, icon: Clock3 },
    { label: 'Khóa đặt / hủy trước ca', value: `${settings.lateBookingMinutes} phút`, icon: ShieldCheck },
    { label: 'Khách không đến', value: settings.noShowDeductsSession ? 'Trừ một buổi' : 'Không tự trừ buổi', icon: ServerCog },
    { label: 'Khung giờ công bố lịch', value: publishWindowLabel, icon: CalendarClock },
  ];
  return <div className="space-y-6"><PageHeader eyebrow="CẤU HÌNH HỆ THỐNG" title="Cấu hình đang áp dụng" description="Dữ liệu được đọc trực tiếp từ Backend; không còn lưu cấu hình giả trong trình duyệt." />
    <div className="grid gap-4 xl:grid-cols-[1.1fr_1.9fr]">
      <Surface className="p-6"><p className="text-[10px] font-extrabold tracking-[.15em] text-brand-500">CHI NHÁNH</p><h3 className="mt-2 text-xl font-extrabold">{settings.gymName}</h3><p className="mt-3 text-sm text-[#75696e]">{settings.address || 'Chưa cập nhật địa chỉ'}</p><p className="mt-1 text-sm font-semibold">{settings.phone || 'Chưa cập nhật số điện thoại'}</p></Surface>
      <Surface className="grid gap-3 p-4 sm:grid-cols-2 xl:grid-cols-4">{items.map(({ label, value, icon: Icon }) => <article className="rounded-2xl bg-[#faf7f5] p-5" key={label}><span className="grid size-10 place-items-center rounded-xl bg-white text-brand-500 shadow-sm"><Icon size={18} /></span><p className="mt-5 text-[11px] font-bold text-[#8a7d82]">{label}</p><strong className="mt-1 block text-lg">{value}</strong></article>)}</Surface>
    </div>
    <Surface className="overflow-hidden">
      <div className="border-b px-5 py-4"><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">VẬN HÀNH</p><h3 className="mt-1 font-extrabold">Cấu hình hệ thống</h3><p className="mt-1 text-xs text-[#897c81]">Khi đổi giờ hoạt động, Backend dùng ngay cho slot đặt lịch, lớp bổ sung và lịch PT full-time.</p></div>
      <div className="grid gap-4 p-5 md:grid-cols-[1fr_160px_160px_auto] md:items-end">
        <div className="md:col-span-4 grid gap-4 rounded-2xl border border-[#e5dad5] bg-[#faf7f5] p-4 sm:grid-cols-2">
          <Field label="Giờ mở cửa"><Select value={selectedOpeningStart} onChange={(event) => handleOpeningStartChange(event.target.value)}>{openingStartOptions.map((time) => <option key={time} value={time}>{time}</option>)}</Select></Field>
          <Field label="Giờ đóng cửa"><Select value={selectedOpeningEnd} onChange={(event) => handleOpeningEndChange(event.target.value)}>{openingEndOptions.map((time) => <option key={time} value={time}>{time}</option>)}</Select></Field>
        </div>
        <label className="md:col-span-4 flex items-center gap-3 rounded-2xl border border-[#e5dad5] bg-[#faf7f5] p-4 text-[12px] font-bold text-[#4b3d42]">
          <input type="checkbox" checked={publishForm.publishAnytime} onChange={(event) => setPublishForm((form) => ({ ...form, publishAnytime: event.target.checked }))} />
          Công bố bất cứ lúc nào
        </label>
        {!publishForm.publishAnytime ? <>
          <Field label="Ngày được công bố">
            <Select value={String(publishForm.publishDayOffset ?? -1)} onChange={(event) => setPublishForm((form) => ({ ...form, publishDayOffset: Number(event.target.value) }))}>
              <option value="-1">Chủ nhật trước tuần tập</option>
              <option value="-2">Thứ Bảy trước tuần tập</option>
              <option value="-3">Thứ Sáu trước tuần tập</option>
              <option value="0">Thứ Hai tuần tập</option>
            </Select>
          </Field>
          <Field label="Từ giờ"><Input type="time" value={publishForm.publishStartTime} onChange={(event) => setPublishForm((form) => ({ ...form, publishStartTime: event.target.value }))} /></Field>
          <Field label="Đến giờ"><Input type="time" value={publishForm.publishEndTime} onChange={(event) => setPublishForm((form) => ({ ...form, publishEndTime: event.target.value }))} /></Field>
        </> : <div className="md:col-span-3 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-bold text-emerald-800">Admin có thể bấm công bố lịch bất cứ khi nào lịch đang ở trạng thái xếp lịch.</div>}
        <Button disabled={savingPublishWindow || openingHoursInvalid} onClick={() => void savePublishWindow()}>{savingPublishWindow ? 'Đang lưu...' : 'Lưu cấu hình'}</Button>
      </div>
      <div className="border-t bg-[#faf7f5] px-5 py-3 text-[11px] font-semibold text-[#7c6f74]">
        <p>Đang chọn: {selectedPublishLabel}</p>
        <p className="mt-1">Giờ hoạt động đang chọn: {publishForm.openingStart}–{publishForm.openingEnd}</p>
        <p className="mt-1 text-[#9a8d92]">Đã lưu trên Backend: {savedPublishLabel}</p>
      </div>
    </Surface>
    <Surface className="overflow-hidden">
      <div className="border-b px-5 py-4"><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">QUẢN TRỊ HỆ THỐNG</p><h3 className="mt-1 font-extrabold">Chi nhánh và quyền truy cập</h3><p className="mt-1 text-xs text-[#897c81]">Backend kiểm tra quyền trước khi tạo; Admin vận hành thông thường không thể tự nâng quyền.</p></div>
      <div className="grid gap-px bg-[#eadfda] md:grid-cols-3">
        <div className="bg-white p-5"><span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-500"><Building2 size={18} /></span><strong className="mt-4 block">Chi nhánh phòng gym</strong><p className="mt-1 text-xs leading-5 text-[#887b80]">{branches.length} chi nhánh Admin hiện được phép xem.</p><Button variant="secondary" className="mt-4" onClick={() => setBranchOpen(true)}>Tạo chi nhánh</Button></div>
        <div className="bg-white p-5"><span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-500"><UserCog size={18} /></span><strong className="mt-4 block">Tài khoản quản trị</strong><p className="mt-1 text-xs leading-5 text-[#887b80]">Gán phạm vi chi nhánh và đúng ba quyền quản trị hệ thống.</p><Button variant="secondary" className="mt-4" onClick={() => { setAccountRole('ADMIN'); setAdminOpen(true); }}>Cấp tài khoản Admin</Button></div>
        <div className="bg-white p-5"><span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-500"><UserRoundCheck size={18} /></span><strong className="mt-4 block">Tài khoản lễ tân</strong><p className="mt-1 text-xs leading-5 text-[#887b80]">Nhân sự quầy gym đăng nhập hệ thống vận hành theo chi nhánh được gán.</p><Button variant="secondary" className="mt-4" onClick={() => { setAccountRole('RECEPTIONIST'); setAdminOpen(true); }}>Cấp tài khoản Lễ tân</Button></div>
      </div>
    </Surface>
    <Surface className="flex flex-col gap-4 border border-[#efd8e1] p-5 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">BẢO MẬT PHIÊN</p><strong className="mt-1 block">Đăng xuất khỏi tất cả thiết bị</strong><p className="mt-1 text-xs text-[#897c81]">Thu hồi mọi refresh token của tài khoản khi nghi ngờ lộ phiên đăng nhập.</p></div><Button variant="secondary" disabled={loggingOutAll} onClick={() => void logoutAllDevices()}><LogOut size={16} /> {loggingOutAll ? 'Đang thu hồi…' : 'Đăng xuất mọi thiết bị'}</Button></Surface>
    <Surface className="border border-[#efd8e1] bg-brand-50/50 p-5 text-sm text-[#6f5e65]"><strong className="text-brand-600">Nguồn cấu hình: Backend</strong><p className="mt-1">Các cấu hình nghiệp vụ quan trọng được lưu và kiểm tra bởi Backend để UI và rule vận hành luôn đồng bộ.</p></Surface>

    <Dialog.Root open={branchOpen} onOpenChange={setBranchOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" /><Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(520px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border bg-white p-6 shadow-2xl focus:outline-none"><Dialog.Close className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl hover:bg-[#f5efec]"><X size={17} /></Dialog.Close><Dialog.Title className="text-xl font-extrabold">Tạo chi nhánh</Dialog.Title><Dialog.Description className="mt-2 text-xs leading-5 text-[#887b80]">Mã chi nhánh chỉ gồm chữ, số, gạch ngang hoặc gạch dưới.</Dialog.Description><div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="Mã chi nhánh"><Input value={branchForm.code} onChange={(event) => setBranchForm((form) => ({ ...form, code: event.target.value }))} placeholder="Q1" /></Field><Field label="Tên chi nhánh"><Input value={branchForm.name} onChange={(event) => setBranchForm((form) => ({ ...form, name: event.target.value }))} placeholder="HP Fitness Quận 1" /></Field><div className="sm:col-span-2"><Field label="Địa chỉ"><Input value={branchForm.address} onChange={(event) => setBranchForm((form) => ({ ...form, address: event.target.value }))} /></Field></div><div className="sm:col-span-2"><Field label="Số điện thoại"><Input inputMode="tel" value={branchForm.phone} onChange={(event) => setBranchForm((form) => ({ ...form, phone: event.target.value }))} /></Field></div></div><div className="mt-6 flex justify-end gap-2"><Dialog.Close asChild><Button variant="secondary">Hủy</Button></Dialog.Close><Button disabled={busy || !branchForm.code.trim() || !branchForm.name.trim()} onClick={() => void createBranch()}>{busy ? 'Đang tạo…' : 'Tạo chi nhánh'}</Button></div></Dialog.Content></Dialog.Portal></Dialog.Root>

    <Dialog.Root open={adminOpen} onOpenChange={setAdminOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" /><Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[min(560px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border bg-white p-6 shadow-2xl focus:outline-none"><Dialog.Close className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl hover:bg-[#f5efec]"><X size={17} /></Dialog.Close><Dialog.Title className="text-xl font-extrabold">{accountRole === 'ADMIN' ? 'Cấp tài khoản Admin' : 'Cấp tài khoản Lễ tân'}</Dialog.Title><Dialog.Description className="mt-2 text-xs leading-5 text-[#887b80]">Lần đầu đăng nhập chỉ cần số điện thoại và bắt buộc tạo mật khẩu riêng. Lễ tân chỉ dùng phạm vi chi nhánh, không có quyền hệ thống.</Dialog.Description><div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="Loại tài khoản"><Select value={accountRole} onChange={(event) => setAccountRole(event.target.value as 'ADMIN' | 'RECEPTIONIST')}><option value="RECEPTIONIST">Lễ tân phòng gym</option><option value="ADMIN">Admin quản trị</option></Select></Field><Field label="Số điện thoại"><Input inputMode="tel" value={adminPhone} onChange={(event) => setAdminPhone(event.target.value)} placeholder="090 123 4567" /></Field></div><fieldset className="mt-5"><legend className="text-xs font-bold">Chi nhánh được quản lý</legend><div className="mt-2 grid gap-2">{branches.map((branch) => <label className="flex items-center gap-3 rounded-xl border p-3 text-sm" key={branch.id}><input type="checkbox" checked={adminBranchIds.includes(branch.id)} onChange={() => setAdminBranchIds((items) => items.includes(branch.id) ? items.filter((id) => id !== branch.id) : [...items, branch.id])} /><span><strong>{branch.name}</strong><small className="ml-2 text-[#92858a]">{branch.code}</small></span></label>)}</div></fieldset>{accountRole === 'ADMIN' ? <fieldset className="mt-5"><legend className="text-xs font-bold">Quyền hệ thống</legend><div className="mt-2 grid gap-2">{([['VIEW_ALL_BRANCHES', 'Xem tất cả chi nhánh'], ['MANAGE_BRANCHES', 'Tạo và quản lý chi nhánh'], ['MANAGE_ADMINS', 'Cấp tài khoản Admin']] as const).map(([permission, label]) => <label className="flex items-center gap-3 rounded-xl border p-3 text-sm" key={permission}><input type="checkbox" checked={permissions.includes(permission)} onChange={() => setPermissions((items) => items.includes(permission) ? items.filter((item) => item !== permission) : [...items, permission])} />{label}</label>)}</div></fieldset> : <div className="mt-5 rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 text-[12px] font-bold text-emerald-800">Lễ tân được vào hệ thống theo chi nhánh được chọn và không được cấp quyền quản trị hệ thống.</div>}<div className="mt-6 flex justify-end gap-2"><Dialog.Close asChild><Button variant="secondary">Hủy</Button></Dialog.Close><Button disabled={busy || adminPhone.replace(/\D/g, '').length < 9 || !adminBranchIds.length || (accountRole === 'ADMIN' && !permissions.length)} onClick={() => void createAdmin()}>{busy ? 'Đang cấp…' : accountRole === 'ADMIN' ? 'Cấp tài khoản Admin' : 'Cấp tài khoản Lễ tân'}</Button></div></Dialog.Content></Dialog.Portal></Dialog.Root>
  </div>;
}
