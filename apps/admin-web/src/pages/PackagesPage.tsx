import * as Dialog from '@radix-ui/react-dialog';
import { CalendarClock, PauseCircle, Pencil, PlayCircle, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Field, Input, SearchInput, Select } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { apiErrorMessage, backend, type BackendPackagePlan, type BackendPackagePlanInput } from '../services/api';
import { useAdminStore } from '../store/AdminStore';
import { packageMeta, type CustomerPackage } from '../types/admin';
import { canUsePackage } from '../utils/payments';

const PAGE_SIZE = 8;

const packageStatusLabel = {
  ACTIVE: 'Đang tập',
  PAUSED: 'Bảo lưu',
  AWAITING_ASSESSMENT: 'Chờ đánh giá',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
} as const;

type PackageStatusFilter = CustomerPackage['status'] | 'ALL';
type PlanForm = {
  id?: string;
  code: string;
  name: string;
  priceVnd: string;
  capacity: string;
  totalSessions: string;
  displayOrder: string;
  active: boolean;
};

const emptyPlanForm: PlanForm = {
  code: '',
  name: '',
  priceVnd: '',
  capacity: '1',
  totalSessions: '12',
  displayOrder: '0',
  active: true,
};

function money(value: number) {
  return `${value.toLocaleString('vi-VN')}đ`;
}

function planFromMeta(): BackendPackagePlan[] {
  return Object.entries(packageMeta).map(([code, meta], index) => ({
    id: code,
    code,
    name: meta.name,
    priceVnd: meta.listPrice,
    capacity: meta.capacity,
    totalSessions: 12,
    displayOrder: index,
    status: 'ACTIVE',
  }));
}

function toForm(plan: BackendPackagePlan): PlanForm {
  return {
    id: plan.id,
    code: plan.code,
    name: plan.name,
    priceVnd: String(plan.priceVnd),
    capacity: String(plan.capacity),
    totalSessions: String(plan.totalSessions),
    displayOrder: String(plan.displayOrder ?? 0),
    active: (plan.status ?? 'ACTIVE') === 'ACTIVE',
  };
}

function toInput(form: PlanForm): BackendPackagePlanInput {
  return {
    code: form.code.trim().toUpperCase(),
    name: form.name.trim(),
    priceVnd: Number(form.priceVnd),
    capacity: Number(form.capacity),
    totalSessions: Number(form.totalSessions),
    displayOrder: Number(form.displayOrder),
    active: form.active,
  };
}

function Pagination({ page, totalPages, onPageChange }: { page: number; totalPages: number; onPageChange: (page: number) => void }) {
  if (totalPages <= 1) return null;
  return <div className="flex items-center justify-between border-t px-5 py-3">
    <span className="text-[11px] font-semibold text-[#8b7e83]">Trang {page}/{totalPages}</span>
    <div className="flex gap-2">
      <Button variant="secondary" className="!min-h-9 !px-3" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Trước</Button>
      <Button variant="secondary" className="!min-h-9 !px-3" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)}>Sau</Button>
    </div>
  </div>;
}

export function PackagesPage() {
  const { packages, customers, setPackageStatus } = useAdminStore();
  const [searchParams] = useSearchParams();
  const targetPackageId = searchParams.get('package');
  const [plans, setPlans] = useState<BackendPackagePlan[]>(planFromMeta());
  const [planOpen, setPlanOpen] = useState(false);
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlanForm);
  const [planBusy, setPlanBusy] = useState(false);
  const [packageSearch, setPackageSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<PackageStatusFilter>('ALL');
  const [page, setPage] = useState(1);

  const customerById = useMemo(() => new Map(customers.map((customer) => [customer.id, customer])), [customers]);
  const sortedPlans = [...plans].sort((left, right) => (left.displayOrder ?? 0) - (right.displayOrder ?? 0));

  const loadPlans = async () => {
    try {
      setPlans(await backend.adminPackagePlans());
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  useEffect(() => {
    void loadPlans();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [packageSearch, statusFilter]);

  const openCreatePlan = () => {
    setPlanForm({ ...emptyPlanForm, displayOrder: String(sortedPlans.length + 1) });
    setPlanOpen(true);
  };

  const openEditPlan = (plan: BackendPackagePlan) => {
    setPlanForm(toForm(plan));
    setPlanOpen(true);
  };

  const submitPlan = async () => {
    const input = toInput(planForm);
    if (!input.code || !input.name || input.priceVnd < 0 || input.capacity < 1 || input.totalSessions < 1) {
      toast.error('Vui lòng nhập đầy đủ thông tin gói hợp lệ');
      return;
    }
    setPlanBusy(true);
    try {
      if (planForm.id) await backend.updatePackagePlan(planForm.id, input);
      else await backend.createPackagePlan(input);
      await loadPlans();
      setPlanOpen(false);
      toast.success(planForm.id ? 'Đã cập nhật gói bán' : 'Đã tạo gói bán mới');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setPlanBusy(false);
    }
  };

  const deletePlan = async (plan: BackendPackagePlan) => {
    if (!window.confirm(`Ngưng bán gói "${plan.name}"? Gói khách đã mua vẫn được giữ lịch sử.`)) return;
    try {
      await backend.deletePackagePlan(plan.id);
      await loadPlans();
      toast.success('Đã ngưng bán gói');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    }
  };

  const keyword = packageSearch.trim().toLocaleLowerCase('vi');
  const trackedPackages = packages
    .filter((item) => {
      const customer = customerById.get(item.customerId);
      const searchable = `${customer?.name ?? ''} ${customer?.code ?? ''} ${customer?.phone ?? ''} ${packageMeta[item.type]?.name ?? item.type}`.toLocaleLowerCase('vi');
      return (!keyword || searchable.includes(keyword)) && (statusFilter === 'ALL' || item.status === statusFilter);
    })
    .sort((left, right) => left.id === targetPackageId ? -1 : right.id === targetPackageId ? 1 : right.purchasedAt.localeCompare(left.purchasedAt));
  const totalPages = Math.max(1, Math.ceil(trackedPackages.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedPackages = trackedPackages.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return <div className="space-y-5">
    <PageHeader compact eyebrow="GÓI KHÁCH HÀNG" title="Quản lý gói và tiến trình tập" actions={<Button onClick={openCreatePlan}><Plus size={16} /> Tạo gói mới</Button>} />
    <div className="flex items-center gap-3 rounded-2xl border border-[#cfe5da] bg-[#edf7f2] p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm"><ShieldCheck size={17} /></span><strong className="text-[12px] text-emerald-900">Danh mục gói dùng để bán cho khách · gói đã mua được tracking tiến trình ở bảng bên dưới</strong></div>

    <Surface className="overflow-hidden">
      <div className="border-b p-5"><h3 className="font-extrabold">Danh mục gói đang bán</h3><p className="mt-1 text-[12px] text-[#897c81]">Tạo, sửa hoặc ngưng bán loại gói. Không xoá cứng để giữ dữ liệu lịch sử.</p></div>
      <div className="grid gap-4 p-5 md:grid-cols-3">
        {sortedPlans.map((plan) => <div className={`rounded-2xl border p-5 transition hover:-translate-y-0.5 ${plan.status === 'ACTIVE' ? 'border-[#e7ddd8] bg-white' : 'border-[#eadfd9] bg-[#faf7f5] opacity-70'}`} key={plan.id}>
          <div className="flex items-start justify-between gap-3"><StatusBadge tone={plan.status === 'ACTIVE' ? 'berry' : 'neutral'}>{plan.totalSessions} BUỔI</StatusBadge><StatusBadge tone={plan.status === 'ACTIVE' ? 'success' : 'neutral'}>{plan.status === 'ACTIVE' ? 'Đang bán' : 'Ngưng bán'}</StatusBadge></div>
          <h3 className="mt-4 text-lg font-extrabold">{plan.name}</h3>
          <p className="mt-2 text-2xl font-extrabold text-brand-500">{money(plan.priceVnd)}</p>
          <p className="mt-2 text-[11px] text-[#877a80]">Mã {plan.code} · tối đa {plan.capacity} khách/PT/ca</p>
          <div className="mt-5 flex gap-2"><Button variant="secondary" className="!min-h-9 !px-3" onClick={() => openEditPlan(plan)}><Pencil size={14} /> Sửa</Button>{plan.status === 'ACTIVE' ? <Button variant="secondary" className="!min-h-9 !px-3" onClick={() => void deletePlan(plan)}><Trash2 size={14} /> Ngưng bán</Button> : null}</div>
        </div>)}
      </div>
    </Surface>

    <Surface className="overflow-hidden">
      <div className="flex flex-col gap-4 border-b p-5 xl:flex-row xl:items-center xl:justify-between">
        <div><h3 className="font-extrabold">Theo dõi tiến trình gói khách hàng</h3><p className="mt-1 text-[12px] text-[#897c81]">{trackedPackages.length} gói phù hợp · theo dõi quyền tập, buổi đã tập và lịch sắp tới.</p>{targetPackageId ? <p className="mt-1 text-xs text-brand-600">Gói được mở từ báo cáo đang ở đầu danh sách.</p> : null}</div>
        <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto xl:shrink-0"><SearchInput className="sm:w-72" value={packageSearch} onChange={(event) => setPackageSearch(event.target.value)} onClear={() => setPackageSearch('')} placeholder="Tìm khách..." /><Select className="!mt-0 sm:w-44" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as PackageStatusFilter)}><option value="ALL">Tất cả</option>{Object.entries(packageStatusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select></div>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-[960px] text-left text-[13px]"><thead className="bg-[#faf7f5] text-[9px] font-extrabold tracking-[.13em] text-[#8d8185]"><tr>{['KHÁCH', 'GÓI ĐANG DÙNG', 'TIẾN TRÌNH TẬP', 'GIÁ ĐÃ THU', 'QUYỀN TẬP', 'TRẠNG THÁI', 'THAO TÁC'].map((x) => <th className="px-5 py-3" key={x}>{x}</th>)}</tr></thead><tbody>{pagedPackages.map((item) => { const customer = customerById.get(item.customerId); const canTrain = canUsePackage(item) && customer?.status === 'ACTIVE'; const progress = Math.min(100, item.totalSessions ? item.completedSessions / item.totalSessions * 100 : 0); return <tr className={`border-t transition hover:bg-brand-50/20 ${item.id === targetPackageId ? 'bg-brand-50 ring-1 ring-inset ring-brand-200' : ''}`} key={item.id}><td className="px-5 py-4 font-bold">{customer?.name}<small className="mt-0.5 block font-normal text-[#91858a]">{customer?.code} · {customer?.phone}</small></td><td className="px-5 py-4 font-semibold">{packageMeta[item.type]?.shortName ?? item.type}</td><td className="px-5 py-4"><div className="min-w-[190px]"><div className="flex items-center justify-between gap-3"><strong>{item.completedSessions}/{item.totalSessions} buổi</strong>{item.reservedSessions > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand-500" title="Số buổi đã đặt nhưng chưa hoàn thành"><CalendarClock size={12} /> {item.reservedSessions} lịch sắp tới</span>}</div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eee5e2]"><span className="block h-full rounded-full bg-gradient-to-r from-brand-500 to-[#dc4775]" style={{ width: `${progress}%` }} /></div></div></td><td className="px-5 py-4"><strong>{money(item.salePrice)}</strong></td><td className="px-5 py-4">{canTrain ? <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700"><ShieldCheck size={15} /> Được tập</span> : <span className="text-[11px] font-semibold text-[#82757a]">Tạm dừng</span>}</td><td className="px-5 py-4"><StatusBadge tone={item.status === 'ACTIVE' ? 'success' : item.status === 'AWAITING_ASSESSMENT' ? 'berry' : 'neutral'}>{packageStatusLabel[item.status]}</StatusBadge></td><td className="px-5 py-4">{item.status === 'ACTIVE' && <Button variant="secondary" onClick={() => setPackageStatus(item.id, 'PAUSED')}><PauseCircle size={15} /> Bảo lưu</Button>}{item.status === 'PAUSED' && <Button onClick={() => setPackageStatus(item.id, 'ACTIVE')}><PlayCircle size={15} /> Kích hoạt</Button>}</td></tr>; })}</tbody></table></div>
      {!pagedPackages.length ? <EmptyState title="Không tìm thấy gói khách hàng" description="Thử đổi từ khóa hoặc bộ lọc trạng thái." /> : null}
      <Pagination page={safePage} totalPages={totalPages} onPageChange={setPage} />
    </Surface>

    <Dialog.Root open={planOpen} onOpenChange={setPlanOpen}>
      <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" /><Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(560px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-[#e5dad5] bg-white p-6 shadow-2xl focus:outline-none"><Dialog.Close aria-label="Đóng" className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl text-[#83767b] transition hover:bg-[#f5efec]"><X size={18} /></Dialog.Close><p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">DANH MỤC GÓI</p><Dialog.Title className="mt-2 text-2xl font-extrabold">{planForm.id ? 'Cập nhật gói bán' : 'Tạo gói mới'}</Dialog.Title><Dialog.Description className="mt-2 text-[12px] leading-5 text-[#817479]">Thông tin này dùng để bán gói mới. Gói khách đã mua không bị thay đổi ngược.</Dialog.Description><div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="Mã gói"><Input value={planForm.code} onChange={(event) => setPlanForm((form) => ({ ...form, code: event.target.value }))} placeholder="GROUP_1_TO_5" /></Field><Field label="Tên gói"><Input value={planForm.name} onChange={(event) => setPlanForm((form) => ({ ...form, name: event.target.value }))} placeholder="Gói nhóm 1:5" /></Field><Field label="Giá bán"><Input inputMode="numeric" value={planForm.priceVnd} onChange={(event) => setPlanForm((form) => ({ ...form, priceVnd: event.target.value.replace(/\D/g, '') }))} placeholder="2600000" /></Field><Field label="Số buổi"><Input inputMode="numeric" value={planForm.totalSessions} onChange={(event) => setPlanForm((form) => ({ ...form, totalSessions: event.target.value.replace(/\D/g, '') }))} /></Field><Field label="Sức chứa / PT"><Input inputMode="numeric" value={planForm.capacity} onChange={(event) => setPlanForm((form) => ({ ...form, capacity: event.target.value.replace(/\D/g, '') }))} /></Field><Field label="Thứ tự hiển thị"><Input inputMode="numeric" value={planForm.displayOrder} onChange={(event) => setPlanForm((form) => ({ ...form, displayOrder: event.target.value.replace(/\D/g, '') }))} /></Field><label className="sm:col-span-2 flex items-center gap-3 rounded-2xl border border-[#e5dad5] bg-[#faf7f5] p-4 text-[12px] font-bold text-[#4b3d42]"><input type="checkbox" checked={planForm.active} onChange={(event) => setPlanForm((form) => ({ ...form, active: event.target.checked }))} />Đang bán gói này</label></div><div className="mt-6 flex justify-end gap-2"><Dialog.Close asChild><Button variant="secondary">Hủy</Button></Dialog.Close><Button disabled={planBusy} onClick={() => void submitPlan()}>{planBusy ? 'Đang lưu...' : 'Lưu gói'}</Button></div></Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </div>;
}
