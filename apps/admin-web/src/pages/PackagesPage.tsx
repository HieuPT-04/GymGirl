import * as Dialog from '@radix-ui/react-dialog';
import { Pencil, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/FormField';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { apiErrorMessage, backend, type BackendPackagePlan, type BackendPackagePlanInput } from '../services/api';
import { packageMeta } from '../types/admin';

const packageStatusLabel = {
  ACTIVE: 'Đang tập',
  PAUSED: 'Bảo lưu',
  AWAITING_ASSESSMENT: 'Chờ đánh giá',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
} as const;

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

export function PackagesPage() {
  const [plans, setPlans] = useState<BackendPackagePlan[]>(planFromMeta());
  const [planOpen, setPlanOpen] = useState(false);
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlanForm);
  const [planBusy, setPlanBusy] = useState(false);
  const [deletingPlanId, setDeletingPlanId] = useState<string | null>(null);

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
    if (deletingPlanId) return;
    setDeletingPlanId(plan.id);
    try {
      await backend.deletePackagePlan(plan.id);
      await loadPlans();
      toast.success('Đã ngưng bán gói');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setDeletingPlanId(null);
    }
  };

  return <div className="space-y-5">
    <PageHeader compact eyebrow="GÓI KHÁCH HÀNG" title="Quản lý danh mục gói tập" actions={<Button onClick={openCreatePlan}><Plus size={16} /> Tạo gói mới</Button>} />
    <div className="flex items-center gap-3 rounded-2xl border border-[#cfe5da] bg-[#edf7f2] p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm"><ShieldCheck size={17} /></span><strong className="text-[12px] text-emerald-900">Danh mục gói dùng để bán cho khách. Theo dõi tiến trình gói khách hàng đã được chuyển sang CRM.</strong></div>

    <Surface className="overflow-hidden">
      <div className="border-b p-5"><h3 className="font-extrabold">Danh mục gói đang bán</h3><p className="mt-1 text-[12px] text-[#897c81]">Tạo, sửa hoặc ngưng bán loại gói. Không xoá cứng để giữ dữ liệu lịch sử.</p></div>
      <div className="grid gap-4 p-5 md:grid-cols-3">
        {sortedPlans.map((plan) => <div className={`rounded-2xl border p-5 transition hover:-translate-y-0.5 ${plan.status === 'ACTIVE' ? 'border-[#e7ddd8] bg-white' : 'border-[#eadfd9] bg-[#faf7f5] opacity-70'}`} key={plan.id}>
          <div className="flex items-start justify-between gap-3"><StatusBadge tone={plan.status === 'ACTIVE' ? 'berry' : 'neutral'}>{plan.totalSessions} BUỔI</StatusBadge><StatusBadge tone={plan.status === 'ACTIVE' ? 'success' : 'neutral'}>{plan.status === 'ACTIVE' ? 'Đang bán' : 'Ngưng bán'}</StatusBadge></div>
          <h3 className="mt-4 text-lg font-extrabold">{plan.name}</h3>
          <p className="mt-2 text-2xl font-extrabold text-brand-500">{money(plan.priceVnd)}</p>
          <p className="mt-2 text-[11px] text-[#877a80]">Mã {plan.code} · tối đa {plan.capacity} khách/PT/ca</p>
          <div className="mt-5 flex gap-2"><Button variant="secondary" className="!min-h-9 !px-3" disabled={Boolean(deletingPlanId)} onClick={() => openEditPlan(plan)}><Pencil size={14} /> Sửa</Button>{plan.status === 'ACTIVE' ? <Button variant="secondary" className="!min-h-9 !px-3" disabled={Boolean(deletingPlanId)} loading={deletingPlanId === plan.id} loadingText="Đang ngưng…" onClick={() => void deletePlan(plan)}><Trash2 size={14} /> Ngưng bán</Button> : null}</div>
        </div>)}
      </div>
    </Surface>

    <Dialog.Root open={planOpen} onOpenChange={setPlanOpen}>
      <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-ink/45 backdrop-blur-sm" /><Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[min(560px,calc(100%-32px))] -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-[#e5dad5] bg-white p-6 shadow-2xl focus:outline-none"><Dialog.Close aria-label="Đóng" className="absolute right-5 top-5 grid size-9 place-items-center rounded-xl text-[#83767b] transition hover:bg-[#f5efec]"><X size={18} /></Dialog.Close><p className="text-[9px] font-extrabold tracking-[.18em] text-brand-500">DANH MỤC GÓI</p><Dialog.Title className="mt-2 text-2xl font-extrabold">{planForm.id ? 'Cập nhật gói bán' : 'Tạo gói mới'}</Dialog.Title><Dialog.Description className="mt-2 text-[12px] leading-5 text-[#817479]">Thông tin này dùng để bán gói mới. Gói khách đã mua không bị thay đổi ngược.</Dialog.Description><div className="mt-5 grid gap-4 sm:grid-cols-2"><Field label="Mã gói"><Input value={planForm.code} onChange={(event) => setPlanForm((form) => ({ ...form, code: event.target.value }))} placeholder="GROUP_1_TO_5" /></Field><Field label="Tên gói"><Input value={planForm.name} onChange={(event) => setPlanForm((form) => ({ ...form, name: event.target.value }))} placeholder="Gói nhóm 1:5" /></Field><Field label="Giá bán"><Input inputMode="numeric" value={planForm.priceVnd} onChange={(event) => setPlanForm((form) => ({ ...form, priceVnd: event.target.value.replace(/\D/g, '') }))} placeholder="2600000" /></Field><Field label="Số buổi"><Input inputMode="numeric" value={planForm.totalSessions} onChange={(event) => setPlanForm((form) => ({ ...form, totalSessions: event.target.value.replace(/\D/g, '') }))} /></Field><Field label="Sức chứa / PT"><Input inputMode="numeric" value={planForm.capacity} onChange={(event) => setPlanForm((form) => ({ ...form, capacity: event.target.value.replace(/\D/g, '') }))} /></Field><Field label="Thứ tự hiển thị"><Input inputMode="numeric" value={planForm.displayOrder} onChange={(event) => setPlanForm((form) => ({ ...form, displayOrder: event.target.value.replace(/\D/g, '') }))} /></Field><label className="sm:col-span-2 flex items-center gap-3 rounded-2xl border border-[#e5dad5] bg-[#faf7f5] p-4 text-[12px] font-bold text-[#4b3d42]"><input type="checkbox" checked={planForm.active} onChange={(event) => setPlanForm((form) => ({ ...form, active: event.target.checked }))} />Đang bán gói này</label></div><div className="mt-6 flex justify-end gap-2"><Dialog.Close asChild><Button variant="secondary">Hủy</Button></Dialog.Close><Button disabled={planBusy} onClick={() => void submitPlan()}>{planBusy ? 'Đang lưu...' : 'Lưu gói'}</Button></div></Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </div>;
}
