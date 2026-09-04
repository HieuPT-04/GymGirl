import * as Dialog from '@radix-ui/react-dialog';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, History, LockKeyhole, Plus, RotateCcw, Ruler, ShieldCheck, ShoppingBag, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Button } from '../components/ui/Button';
import { Field, Input, SearchInput, Select, Textarea } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import { packageMeta, type Customer, type CustomerPackage, type CustomerStatus, type PackageType } from '../types/admin';
import { canUsePackage, packageUsageSummary } from '../utils/payments';
import { currentBusinessDate } from '../utils/week';

const schema = z.object({
  name: z.string().min(2, 'Nhập họ tên'),
  phone: z.string().min(9, 'Số điện thoại chưa hợp lệ'),
  birthDate: z.string().min(1, 'Chọn ngày sinh'),
  goal: z.string().min(3, 'Nhập mục tiêu'),
  health: z.string().min(3, 'Nhập thông tin sức khỏe'),
  joinedAt: z.string().min(1),
  packageType: z.enum(['GROUP_1_5', 'SEMI_PRIVATE_1_2', 'PRIVATE_1_1']),
  paymentMethod: z.enum(['CASH', 'TRANSFER']),
  initialMeasures: z.object({
    height: z.number({ error: 'Nhập chiều cao ban đầu' }).min(100, 'Chiều cao chưa hợp lệ').max(230, 'Chiều cao chưa hợp lệ'),
    weight: z.number({ error: 'Nhập cân nặng ban đầu' }).min(30, 'Cân nặng tối thiểu 30kg').max(250, 'Cân nặng chưa hợp lệ'),
    chest: z.number({ error: 'Nhập vòng ngực ban đầu' }).min(40, 'Vòng ngực chưa hợp lệ').max(200, 'Vòng ngực chưa hợp lệ'),
    waist: z.number({ error: 'Nhập vòng eo ban đầu' }).min(40, 'Vòng eo chưa hợp lệ').max(200, 'Vòng eo chưa hợp lệ'),
    hip: z.number({ error: 'Nhập vòng mông ban đầu' }).min(40, 'Vòng mông chưa hợp lệ').max(200, 'Vòng mông chưa hợp lệ'),
  }),
});
const renewalSchema = z.object({
  purchasedAt: z.string().min(1, 'Chọn ngày mua gói'),
  packageType: z.enum(['GROUP_1_5', 'SEMI_PRIVATE_1_2', 'PRIVATE_1_1']),
  paymentMethod: z.enum(['CASH', 'TRANSFER']),
  initialMeasures: z.object({
    height: z.number({ error: 'Nhập chiều cao đầu gói' }).min(100, 'Chiều cao chưa hợp lệ').max(230, 'Chiều cao chưa hợp lệ'),
    weight: z.number({ error: 'Nhập cân nặng đầu gói mới' }).min(30, 'Cân nặng tối thiểu 30kg').max(250, 'Cân nặng chưa hợp lệ'),
    chest: z.number({ error: 'Nhập vòng ngực đầu gói mới' }).min(40, 'Vòng ngực chưa hợp lệ').max(200, 'Vòng ngực chưa hợp lệ'),
    waist: z.number({ error: 'Nhập vòng eo đầu gói mới' }).min(40, 'Vòng eo chưa hợp lệ').max(200, 'Vòng eo chưa hợp lệ'),
    hip: z.number({ error: 'Nhập vòng mông đầu gói mới' }).min(40, 'Vòng mông chưa hợp lệ').max(200, 'Vòng mông chưa hợp lệ'),
  }),
});
type FormData = z.infer<typeof schema>;
type FormInput = z.input<typeof schema>;
type RenewalData = z.infer<typeof renewalSchema>;
type RenewalInput = z.input<typeof renewalSchema>;
type StatusFilter = CustomerStatus | 'ALL';

const money = (value: number) => `${value.toLocaleString('vi-VN')}đ`;
const packageStatusLabel: Record<CustomerPackage['status'], string> = {
  ACTIVE: 'Đang tập',
  PAUSED: 'Bảo lưu',
  AWAITING_ASSESSMENT: 'Chờ đánh giá',
  COMPLETED: 'Đã hoàn tất',
  CANCELLED: 'Đã hủy',
};

function accessState(customer: Customer, item?: CustomerPackage) {
  if (customer.status === 'LOCKED') return { label: 'Đã khóa', tone: 'neutral' as const, note: 'Tài khoản bị khóa' };
  if (customer.status === 'PAUSED') return { label: 'Đang bảo lưu', tone: 'warning' as const, note: 'Tạm dừng sử dụng gói' };
  if (!item) return { label: 'Chưa có gói', tone: 'neutral' as const, note: 'Cần tạo gói tập' };
  if (canUsePackage(item)) return { label: 'Được tập', tone: 'success' as const, note: 'Đủ điều kiện đặt lịch' };
  if (item.status === 'AWAITING_ASSESSMENT') return { label: 'Chờ đánh giá', tone: 'berry' as const, note: `Đã hoàn thành ${item.totalSessions} buổi` };
  if (item.status === 'COMPLETED') return { label: 'Đã hoàn tất', tone: 'neutral' as const, note: 'Gói đã được đóng' };
  return { label: 'Tạm dừng', tone: 'neutral' as const, note: 'Gói chưa thể sử dụng' };
}

export function CustomersPage() {
  const { customers, packages, addCustomer, purchaseNextPackage, setCustomerStatus } = useAdminStore();
  const [searchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') ?? '');
  const [packageFilter, setPackageFilter] = useState<PackageType | 'ALL'>('ALL');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [open, setOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  useEffect(() => {
    setSearch(searchParams.get('q') ?? '');
  }, [searchParams]);
  const selected = customers.find((item) => item.id === selectedId);
  const selectedPackage = packages.find((item) => item.id === selected?.currentPackageId);
  const selectedPackages = selected ? packages.filter((item) => item.customerId === selected.id).sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt)) : [];
  const selectedAccess = selected ? accessState(selected, selectedPackage) : null;
  const selectedCanTrain = selectedPackage ? canUsePackage(selectedPackage) && selected?.status === 'ACTIVE' : false;
  const selectedUsage = packageUsageSummary(selectedPackage);
  const selectedTotalSessions = selectedUsage.total;
  const hasFilters = Boolean(search || packageFilter !== 'ALL' || statusFilter !== 'ALL');
  const rows = useMemo(() => customers.filter((customer) => {
    const item = packages.find((entry) => entry.id === customer.currentPackageId);
    const keyword = search.trim().toLowerCase();
    const matchesSearch = !keyword || `${customer.name} ${customer.phone} ${customer.code}`.toLowerCase().includes(keyword);
    const matchesPackage = packageFilter === 'ALL' || item?.type === packageFilter;
    const matchesStatus = statusFilter === 'ALL' || customer.status === statusFilter;
    return matchesSearch && matchesPackage && matchesStatus;
  }), [customers, packages, search, packageFilter, statusFilter]);
  const { register, handleSubmit, reset, watch, formState: { errors, isSubmitting } } = useForm<FormInput, unknown, FormData>({ resolver: zodResolver(schema), defaultValues: { joinedAt: currentBusinessDate(), packageType: 'GROUP_1_5', paymentMethod: 'TRANSFER', initialMeasures: { height: 163 } } });
  const { register: registerRenewal, handleSubmit: handleRenewalSubmit, reset: resetRenewal, watch: watchRenewal, formState: { errors: renewalErrors, isSubmitting: isRenewing } } = useForm<RenewalInput, unknown, RenewalData>({ resolver: zodResolver(renewalSchema), defaultValues: { purchasedAt: currentBusinessDate(), packageType: 'GROUP_1_5', paymentMethod: 'TRANSFER', initialMeasures: { height: 163 } } });
  const selectedPackageType = watch('packageType') ?? 'GROUP_1_5';
  const selectedRenewalType = watchRenewal('packageType') ?? 'GROUP_1_5';
  const submit = async (data: FormData) => { if (await addCustomer(data)) { setOpen(false); reset(); } };
  const submitRenewal = async (data: RenewalData) => { if (selected && await purchaseNextPackage(selected.id, data)) { setRenewOpen(false); resetRenewal(); } };
  const toggleCustomerStatus = async () => {
    if (!selected || updatingStatus) return;
    setUpdatingStatus(true);
    try {
      await setCustomerStatus(selected.id, selected.status === 'LOCKED' ? 'ACTIVE' : 'LOCKED');
    } finally {
      setUpdatingStatus(false);
    }
  };
  const resetFilters = () => { setSearch(''); setPackageFilter('ALL'); setStatusFilter('ALL'); };

  const createDialog = <Dialog.Root open={open} onOpenChange={setOpen}>
    <Dialog.Trigger asChild><Button><Plus size={16} /> Tạo khách hàng</Button></Dialog.Trigger>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" />
      <Dialog.Content className="fixed right-0 top-0 z-50 h-full w-[min(640px,100%)] overflow-y-auto bg-canvas p-6 shadow-2xl md:p-8">
        <div className="flex items-start justify-between">
          <div><Dialog.Title className="text-2xl font-extrabold">Thu tiền & tạo tài khoản</Dialog.Title><Dialog.Description className="mt-2 text-sm text-[#7f7378]">Khách thanh toán đủ và được đo chỉ số đầu gói tại quầy. Lần đầu đăng nhập chỉ cần số điện thoại, sau đó bắt buộc tạo mật khẩu riêng.</Dialog.Description></div>
          <Dialog.Close disabled={isSubmitting} className="rounded-xl border bg-white p-2 disabled:cursor-not-allowed disabled:opacity-45"><X size={18} /></Dialog.Close>
        </div>
        <form className="mt-7 grid gap-4 sm:grid-cols-2" onSubmit={handleSubmit(submit)}>
          <Field label="Họ và tên" error={errors.name?.message}><Input {...register('name')} /></Field>
          <Field label="Số điện thoại" error={errors.phone?.message}><Input {...register('phone')} /></Field>
          <Field label="Ngày sinh" error={errors.birthDate?.message}><Input type="date" {...register('birthDate')} /></Field>
          <Field label="Ngày tham gia"><Input type="date" {...register('joinedAt')} /></Field>
          <div className="sm:col-span-2"><Field label="Mục tiêu" error={errors.goal?.message}><Textarea {...register('goal')} /></Field></div>
          <div className="sm:col-span-2"><Field label="Thông tin sức khỏe" error={errors.health?.message}><Textarea {...register('health')} /></Field></div>
          <section className="sm:col-span-2 rounded-2xl border border-[#eadbd6] bg-white p-4">
            <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500"><Ruler size={17} /></span><div><h3 className="text-sm font-extrabold">Số đo đầu gói · bắt buộc</h3><p className="mt-1 text-[11px] leading-5 text-[#8a7d82]">Đây là mốc ban đầu để so sánh khi hoàn thành gói.</p></div></div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Field label="Chiều cao (cm)" error={errors.initialMeasures?.height?.message}><Input type="number" min="100" max="230" step="0.1" placeholder="Ví dụ 163" {...register('initialMeasures.height', { valueAsNumber: true })} /></Field>
              <Field label="Cân nặng (kg)" error={errors.initialMeasures?.weight?.message}><Input type="number" min="30" max="250" step="0.1" placeholder="Ví dụ 60.5" {...register('initialMeasures.weight', { valueAsNumber: true })} /></Field>
              <Field label="Vòng ngực (cm)" error={errors.initialMeasures?.chest?.message}><Input type="number" min="40" max="200" step="0.1" placeholder="Ví dụ 88" {...register('initialMeasures.chest', { valueAsNumber: true })} /></Field>
              <Field label="Vòng eo (cm)" error={errors.initialMeasures?.waist?.message}><Input type="number" min="40" max="200" step="0.1" placeholder="Ví dụ 72" {...register('initialMeasures.waist', { valueAsNumber: true })} /></Field>
              <Field label="Vòng mông (cm)" error={errors.initialMeasures?.hip?.message}><Input type="number" min="40" max="200" step="0.1" placeholder="Ví dụ 96" {...register('initialMeasures.hip', { valueAsNumber: true })} /></Field>
            </div>
          </section>
          <Field label="Loại gói"><Select {...register('packageType')}>{Object.entries(packageMeta).map(([value, meta]) => <option key={value} value={value}>{meta.name}</option>)}</Select></Field>
          <Field label="Phương thức thanh toán"><Select {...register('paymentMethod')}><option value="TRANSFER">Chuyển khoản</option><option value="CASH">Tiền mặt</option></Select></Field>
          <div className="sm:col-span-2 rounded-2xl border border-[#cfe5da] bg-[#edf7f2] p-4"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-[#5d6f68]">Số tiền cần thu đủ</span><strong className="text-xl text-emerald-800">{money(packageMeta[selectedPackageType].listPrice)}</strong></div><p className="mt-2 text-xs leading-5 text-[#688078]">Giá được lấy tự động theo loại gói, không cho sửa và không hỗ trợ thanh toán một phần.</p></div>
          <div className="sm:col-span-2"><Button className="w-full" type="submit" loading={isSubmitting} loadingText="Đang tạo khách hàng…"><ShieldCheck size={16} /> Xác nhận số đo, thu đủ & tạo tài khoản</Button></div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;

  const renewalDialog = selected && <Dialog.Root open={renewOpen} onOpenChange={setRenewOpen}>
    <Dialog.Portal>
      <Dialog.Overlay className="fixed inset-0 z-50 bg-ink/50 backdrop-blur-sm" />
      <Dialog.Content className="fixed right-0 top-0 z-[60] h-full w-[min(640px,100%)] overflow-y-auto bg-canvas p-6 shadow-2xl md:p-8">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] font-extrabold tracking-[.15em] text-brand-500">{selectedPackage ? 'CHU KỲ TẬP TIẾP THEO' : 'KÍCH HOẠT GÓI ĐẦU TIÊN'}</p>
            <Dialog.Title className="mt-2 text-2xl font-extrabold">{selectedPackage ? 'Mua gói mới' : 'Thu tiền & kích hoạt gói'} cho {selected.name}</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-6 text-[#7f7378]">{selectedPackage ? 'Gói cũ được giữ nguyên trong lịch sử. Gói mới chỉ kích hoạt sau khi thu đủ tiền và ghi nhận lại số đo đầu chu kỳ.' : 'Hồ sơ khách đã tồn tại. Thu đủ tiền và ghi nhận số đo để mở quyền đặt lịch.'}</Dialog.Description>
          </div>
          <Dialog.Close disabled={isRenewing} aria-label="Đóng mua gói" className="rounded-xl border bg-white p-2 disabled:cursor-not-allowed disabled:opacity-45"><X size={18} /></Dialog.Close>
        </div>
        <form className="mt-7 grid gap-4 sm:grid-cols-2" onSubmit={handleRenewalSubmit(submitRenewal)}>
          <Field label="Ngày mua gói" error={renewalErrors.purchasedAt?.message}><Input type="date" {...registerRenewal('purchasedAt')} /></Field>
          <Field label="Loại gói"><Select {...registerRenewal('packageType')}>{Object.entries(packageMeta).map(([value, meta]) => <option key={value} value={value}>{meta.name}</option>)}</Select></Field>
          <section className="sm:col-span-2 rounded-2xl border border-[#eadbd6] bg-white p-4">
            <div className="flex items-start gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-500"><Ruler size={17} /></span><div><h3 className="text-sm font-extrabold">Số đo đầu gói · bắt buộc</h3><p className="mt-1 text-[11px] leading-5 text-[#8a7d82]">Đây là mốc đầu của chu kỳ tập mới.</p></div></div>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <Field label="Chiều cao (cm)" error={renewalErrors.initialMeasures?.height?.message}><Input type="number" min="100" max="230" step="0.1" {...registerRenewal('initialMeasures.height', { valueAsNumber: true })} /></Field>
              <Field label="Cân nặng (kg)" error={renewalErrors.initialMeasures?.weight?.message}><Input type="number" min="30" max="250" step="0.1" {...registerRenewal('initialMeasures.weight', { valueAsNumber: true })} /></Field>
              <Field label="Vòng ngực (cm)" error={renewalErrors.initialMeasures?.chest?.message}><Input type="number" min="40" max="200" step="0.1" {...registerRenewal('initialMeasures.chest', { valueAsNumber: true })} /></Field>
              <Field label="Vòng eo (cm)" error={renewalErrors.initialMeasures?.waist?.message}><Input type="number" min="40" max="200" step="0.1" {...registerRenewal('initialMeasures.waist', { valueAsNumber: true })} /></Field>
              <Field label="Vòng mông (cm)" error={renewalErrors.initialMeasures?.hip?.message}><Input type="number" min="40" max="200" step="0.1" {...registerRenewal('initialMeasures.hip', { valueAsNumber: true })} /></Field>
            </div>
          </section>
          <Field label="Phương thức thanh toán"><Select {...registerRenewal('paymentMethod')}><option value="TRANSFER">Chuyển khoản</option><option value="CASH">Tiền mặt</option></Select></Field>
          <div className="rounded-2xl border border-[#cfe5da] bg-[#edf7f2] p-4"><small className="font-semibold text-[#64766f]">Thu đủ một lần</small><strong className="mt-1 block text-xl text-emerald-800">{money(packageMeta[selectedRenewalType].listPrice)}</strong></div>
          <div className="sm:col-span-2"><Button className="w-full" type="submit" loading={isRenewing} loadingText="Đang kích hoạt gói…"><ShoppingBag size={16} /> Thu đủ & kích hoạt gói</Button></div>
        </form>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>;

  return <div className="space-y-4">
    <PageHeader compact eyebrow="KHÁCH HÀNG" title="Quản lý hồ sơ khách hàng" actions={createDialog} />
    <Surface className="overflow-hidden">
      <div className="border-b border-[#e9dfda] bg-white/75 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(320px,1fr)_210px_180px_auto] xl:items-center">
          <SearchInput className="sm:col-span-2 xl:col-span-1" value={search} onChange={(event) => setSearch(event.target.value)} onClear={() => setSearch('')} placeholder="Tên, số điện thoại hoặc mã khách..." />
          <Select className="!mt-0" value={packageFilter} onChange={(event) => setPackageFilter(event.target.value as PackageType | 'ALL')}><option value="ALL">Tất cả loại gói</option>{Object.entries(packageMeta).map(([value, meta]) => <option key={value} value={value}>{meta.shortName}</option>)}</Select>
          <Select className="!mt-0" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}><option value="ALL">Mọi trạng thái</option><option value="ACTIVE">Đang hoạt động</option><option value="PAUSED">Đang bảo lưu</option><option value="LOCKED">Đã khóa</option></Select>
          <div className="flex items-center justify-between gap-2 sm:col-span-2 xl:col-span-1 xl:justify-end"><span className="inline-flex items-center gap-2 rounded-xl bg-[#f5efec] px-3 py-2 text-[11px] font-bold text-[#76696e]"><SlidersHorizontal size={14} /> {rows.length}/{customers.length} kết quả</span>{hasFilters && <Button variant="ghost" className="!min-h-9 !px-2.5" onClick={resetFilters}><RotateCcw size={14} /> Xóa lọc</Button>}</div>
        </div>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[940px] text-left"><thead className="bg-[#faf7f5] text-[9px] font-extrabold tracking-[.14em] text-[#8a7d82]"><tr>{['KHÁCH HÀNG', 'LIÊN HỆ', 'GÓI HIỆN TẠI', 'TIẾN ĐỘ', 'CÒN LẠI', 'QUYỀN TẬP', ''].map((item, index) => <th className={`px-5 py-3 ${index === 6 ? 'text-right' : ''}`} key={`${item}-${index}`}>{item}</th>)}</tr></thead><tbody>{rows.map((customer) => { const item = packages.find((entry) => entry.id === customer.currentPackageId); const access = accessState(customer, item); const usage = packageUsageSummary(item); return <tr className="border-t text-[13px] transition hover:bg-brand-50/25" key={customer.id}><td className="px-5 py-4"><strong className="block font-bold text-[#2e2327]">{customer.name}</strong><small className="mt-0.5 block text-[10px] font-semibold tracking-[.04em] text-[#9a8d92]">{customer.code}</small></td><td className="px-5 py-4 font-semibold">{customer.phone}</td><td className="px-5 py-4 font-semibold">{item ? packageMeta[item.type].shortName : '—'}</td><td className="px-5 py-4"><div className="flex items-center gap-3"><strong className="min-w-8">{usage.completed}/{usage.total || '—'}</strong><div className="h-1.5 w-24 overflow-hidden rounded-full bg-[#eee5e2]"><span className="block h-full rounded-full bg-gradient-to-r from-brand-500 to-[#dc4775]" style={{ width: `${usage.progress}%` }} /></div></div></td><td className="px-5 py-4"><strong>{item ? `${usage.remaining} buổi` : '—'}</strong>{usage.reserved > 0 && <small className="mt-0.5 block text-[10px] font-bold text-brand-500">{usage.reserved} lịch sắp tới · còn đặt {usage.available}</small>}</td><td className="px-5 py-4"><StatusBadge tone={access.tone}>{access.label}</StatusBadge></td><td className="px-5 py-4 text-right"><Button variant="secondary" className="!min-h-9 !px-3" onClick={() => setSelectedId(customer.id)}><Eye size={14} /> Chi tiết</Button></td></tr> })}</tbody></table>{rows.length === 0 && <EmptyState title="Không tìm thấy khách hàng" description="Thử đổi từ khóa hoặc xóa bớt bộ lọc." />}</div>
      <footer className="border-t bg-[#fcfaf9] px-5 py-3"><p className="text-[11px] text-[#8a7d82]">Hiển thị <strong className="text-ink">{rows.length}</strong> trong tổng số <strong className="text-ink">{customers.length}</strong> khách hàng đã đồng bộ</p></footer>
    </Surface>
    {selected && <div className="fixed inset-0 z-40 bg-ink/35 backdrop-blur-[2px]" onClick={() => setSelectedId(null)}><aside className="absolute right-0 top-0 h-full w-[min(600px,100%)] overflow-y-auto bg-canvas shadow-2xl" onClick={(event) => event.stopPropagation()}>
      <div className="sticky top-0 z-10 flex items-start justify-between border-b border-[#eadfda] bg-canvas/95 px-6 py-5 backdrop-blur md:px-8"><div><div className="flex items-center gap-2"><p className="text-[10px] font-bold tracking-[.16em] text-brand-500">HỒ SƠ · {selected.code}</p>{selectedAccess && <StatusBadge tone={selectedAccess.tone}>{selectedAccess.label}</StatusBadge>}</div><h3 className="mt-2 text-3xl font-extrabold">{selected.name}</h3><p className="mt-1 text-sm font-medium text-[#887b80]">{selected.phone}</p></div><button aria-label="Đóng chi tiết" className="grid size-10 place-items-center rounded-xl border border-[#e2d7d2] bg-white transition hover:bg-[#f8f2f0]" onClick={() => setSelectedId(null)}><X size={18} /></button></div>
      <div className="space-y-5 p-6 md:p-8">
        <section className={`overflow-hidden rounded-3xl border p-5 ${selectedCanTrain ? 'border-[#cfe5da] bg-[#edf7f2]' : 'border-[#eadfda] bg-white'}`}><div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between"><div><div className="flex items-center gap-2 text-[11px] font-extrabold tracking-[.12em] text-[#716469]"><ShieldCheck size={16} /> QUYỀN SỬ DỤNG GÓI</div><h4 className="mt-3 text-xl font-extrabold">{selectedAccess?.label}</h4><p className="mt-1 text-sm text-[#786b70]">{selectedAccess?.note}</p></div>{selectedPackage && <div className="text-left sm:text-right"><p className="text-sm font-bold">{packageMeta[selectedPackage.type].name}</p><p className="mt-1 text-xs text-[#8d8085]">Mua ngày {selectedPackage.purchasedAt}</p></div>}</div>{selectedPackage && <div className="mt-5 flex items-center justify-between rounded-xl bg-white/75 px-4 py-3 text-sm"><span className="font-semibold text-[#66766f]">Đã thanh toán đầy đủ</span><strong className="text-emerald-800">{money(selectedPackage.salePrice)}</strong></div>}</section>
        <section><div className="mb-3 flex items-center justify-between"><h4 className="font-extrabold">Tiến độ gói {selectedTotalSessions || '—'} buổi</h4><span className="text-xs font-semibold text-[#8d8085]">{selectedUsage.completed}/{selectedTotalSessions || '—'} hoàn thành</span></div><div className="grid grid-cols-2 gap-3">{[{ label: 'Đã tập', value: `${selectedUsage.completed}/${selectedTotalSessions || '—'}` }, { label: 'Còn lại', value: String(selectedUsage.remaining) }, { label: 'Lịch sắp tới', value: String(selectedUsage.reserved) }, { label: 'Có thể đặt thêm', value: String(selectedCanTrain ? selectedUsage.available : 0) }].map((item) => <div className="rounded-2xl border border-[#e7dcd7] bg-white p-4" key={item.label}><small className="text-[#8a7d82]">{item.label}</small><strong className="mt-1 block text-2xl">{item.value}</strong></div>)}</div></section>
        {selectedPackage && <section className="rounded-3xl border border-[#eadbd6] bg-white p-5"><div className="flex items-start gap-3"><span className="grid size-9 place-items-center rounded-xl bg-brand-50 text-brand-500"><Ruler size={17} /></span><div><h4 className="font-extrabold">Số đo đầu gói</h4><p className="mt-1 text-[11px] text-[#8b7e83]">Mốc so sánh khi hoàn thành {selectedPackage.totalSessions} buổi.</p></div></div><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">{[{ label: 'Cân nặng', value: `${selectedPackage.initialMeasures.weight} kg` }, { label: 'Vòng ngực', value: `${selectedPackage.initialMeasures.chest} cm` }, { label: 'Vòng eo', value: `${selectedPackage.initialMeasures.waist} cm` }, { label: 'Vòng mông', value: `${selectedPackage.initialMeasures.hip} cm` }].map((item) => <div className="rounded-2xl bg-[#faf7f5] p-3" key={item.label}><small className="text-[10px] text-[#91848a]">{item.label}</small><strong className="mt-1 block text-[15px]">{item.value}</strong></div>)}</div></section>}
        <section className="rounded-3xl border border-[#e7dcd7] bg-white p-5"><div className="flex items-center justify-between"><div className="flex items-center gap-2"><History size={17} className="text-brand-500" /><h4 className="font-extrabold">Lịch sử các gói</h4></div><StatusBadge tone="neutral">{selectedPackages.length} chu kỳ</StatusBadge></div><div className="mt-4 grid gap-3">{selectedPackages.map((item, index) => { const usage = packageUsageSummary(item); return <div className={`rounded-2xl border p-4 ${item.id === selected.currentPackageId ? 'border-brand-200 bg-brand-50/55' : 'border-[#ece2de] bg-[#fcfaf9]'}`} key={item.id}><div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><strong className="text-sm">Chu kỳ {selectedPackages.length - index} · {packageMeta[item.type].shortName}</strong>{item.id === selected.currentPackageId && <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[9px] font-bold text-white">HIỆN TẠI</span>}</div><p className="mt-1 text-[11px] text-[#8a7d82]">Mua ngày {item.purchasedAt} · {money(item.salePrice)} · còn {usage.remaining} buổi</p></div><StatusBadge tone={item.status === 'ACTIVE' ? 'success' : item.status === 'AWAITING_ASSESSMENT' ? 'warning' : 'neutral'}>{packageStatusLabel[item.status]}</StatusBadge></div><div className="mt-3 flex items-center gap-3"><div className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#eee5e2]"><span className="block h-full rounded-full bg-brand-500" style={{ width: `${usage.progress}%` }} /></div><strong className="text-xs">{usage.completed}/{usage.total}</strong></div></div>; })}</div></section>
        <section className="rounded-3xl border border-[#e7dcd7] bg-white p-5"><h4 className="font-extrabold">Thông tin hồ sơ</h4><dl className="mt-4 divide-y divide-[#eee5e1] text-sm">{[['Ngày tham gia', selected.joinedAt], ['Ngày sinh', selected.birthDate], ['Mục tiêu', selected.goal], ['Lưu ý sức khỏe', selected.health]].map(([label, value]) => <div className="grid gap-1 py-3 sm:grid-cols-[132px_1fr]" key={label}><dt className="text-xs font-semibold text-[#91848a]">{label}</dt><dd className="font-semibold leading-5">{value}</dd></div>)}</dl></section>
        <section className="rounded-3xl border border-[#e7dcd7] bg-white p-5"><h4 className="font-extrabold">Thao tác quản trị</h4><p className="mt-1 text-xs leading-5 text-[#8b7e83]">{selectedPackage ? `Chỉ mở chu kỳ mới sau khi gói hiện tại đã đủ ${selectedPackage.totalSessions} buổi và phiếu đánh giá được duyệt.` : 'Hồ sơ chưa có gói. Cần thu đủ và nhập số đo trước khi khách được đặt lịch.'}</p><div className="mt-4 flex flex-wrap gap-2"><Button disabled={Boolean(selectedPackage && selectedPackage.status !== 'COMPLETED')} onClick={() => setRenewOpen(true)}><ShoppingBag size={16} /> {selectedPackage ? 'Mua gói tiếp theo' : 'Kích hoạt gói đầu tiên'}</Button><Button variant={selected.status === 'LOCKED' ? 'secondary' : 'danger'} loading={updatingStatus} loadingText="Đang cập nhật…" onClick={() => void toggleCustomerStatus()}><LockKeyhole size={16} /> {selected.status === 'LOCKED' ? 'Mở khóa tài khoản' : 'Khóa tài khoản'}</Button></div>{selectedPackage && selectedPackage.status !== 'COMPLETED' && <p className="mt-3 rounded-xl bg-[#faf4f1] px-3 py-2 text-[11px] font-semibold text-[#8a645b]">{selectedPackage.status === 'AWAITING_ASSESSMENT' ? 'Đang chờ duyệt kết quả cuối gói; duyệt xong nút mua gói sẽ được mở.' : 'Gói hiện tại vẫn đang hoạt động; chưa cần tạo chu kỳ mới.'}</p>}</section>
      </div>
    </aside></div>}
    {renewalDialog}
  </div>;
}
