import { Dumbbell, Plus, UserRoundCheck, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { Button } from '../components/ui/Button';
import { Field, Input } from '../components/ui/FormField';
import { Surface } from '../components/ui/PageHeader';
import { apiErrorMessage, backend, type BackendAdminAccount } from '../services/api';
import { useAdminStore } from '../store/AdminStore';
import { CoachesPage } from './CoachesPage';
import { CustomersPage } from './CustomersPage';

type PeopleView = 'customers' | 'coaches' | 'receptionists';

export function PeoplePage({ roles = [] }: { roles?: string[] }) {
  const { customers, coaches } = useAdminStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const canManageReceptionists = roles.includes('ADMIN');
  const rawView = searchParams.get('view');
  const activeView: PeopleView = rawView === 'coaches'
    ? 'coaches'
    : rawView === 'receptionists' && canManageReceptionists
      ? 'receptionists'
      : 'customers';

  const selectView = (view: PeopleView) => {
    const next = new URLSearchParams();
    if (view !== 'customers') next.set('view', view);
    setSearchParams(next);
  };

  const tabs = [
    {
      id: 'customers' as const,
      label: 'Khách hàng',
      description: 'Hồ sơ, gói tập và quyền đặt lịch',
      count: customers.length,
      icon: Users,
    },
    {
      id: 'coaches' as const,
      label: 'Huấn luyện viên',
      description: 'Tài khoản, loại nhân sự và lịch PT',
      count: coaches.length,
      icon: Dumbbell,
    },
    canManageReceptionists ? {
      id: 'receptionists' as const,
      label: 'Lễ tân',
      description: 'Nhân sự quầy và chăm sóc khách',
      count: null,
      icon: UserRoundCheck,
    } : null,
  ].filter((item): item is NonNullable<typeof item> => Boolean(item));

  return <div className="space-y-4">
    <Surface className="p-2">
      <div className="grid gap-2 sm:grid-cols-2" role="tablist" aria-label="Loại hồ sơ">
        {tabs.map(({ id, label, description, count, icon: Icon }) => {
          const active = activeView === id;
          return <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => selectView(id)}
            className={`flex min-h-[72px] items-center gap-3 rounded-2xl px-4 py-3 text-left transition duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 ${active
              ? 'bg-[#2b2025] text-white shadow-[0_10px_26px_rgba(43,32,37,.14)]'
              : 'text-[#6f6267] hover:bg-brand-50/60 hover:text-[#2b2025]'}`}
          >
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${active ? 'bg-brand-500 text-white' : 'bg-brand-50 text-brand-500'}`}>
              <Icon size={18} strokeWidth={2} />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-[13px] font-extrabold">{label}</strong>
              <small className={`mt-0.5 block truncate text-[10px] ${active ? 'text-white/55' : 'text-[#91858a]'}`}>{description}</small>
            </span>
            <span className={`grid min-w-8 place-items-center rounded-lg px-2 py-1 text-[10px] font-extrabold tabular-nums ${active ? 'bg-white/10 text-white' : 'bg-[#f3eeec] text-[#776a6f]'}`}>{count ?? 'Mới'}</span>
          </button>;
        })}
      </div>
    </Surface>

    <div role="tabpanel">
      {activeView === 'customers' ? <CustomersPage /> : activeView === 'coaches' ? <CoachesPage /> : <ReceptionistsPage />}
    </div>
  </div>;
}

function ReceptionistsPage() {
  const [branches, setBranches] = useState<Array<{ id: string; code: string; name: string; status: string }>>([]);
  const [receptionists, setReceptionists] = useState<BackendAdminAccount[]>([]);
  const [phone, setPhone] = useState('');
  const [branchIds, setBranchIds] = useState<string[]>([]);
  const [loadingBranches, setLoadingBranches] = useState(true);
  const [loadingReceptionists, setLoadingReceptionists] = useState(true);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    setLoadingBranches(true);
    setLoadingReceptionists(true);
    void Promise.all([
      backend.branches(),
      backend.adminAccounts('RECEPTIONIST'),
    ]).then(([branchItems, receptionistItems]) => {
      setBranches(branchItems);
      setReceptionists(receptionistItems);
      if (branchItems.length === 1) setBranchIds([branchItems[0].id]);
    }).catch((error) => toast.error(apiErrorMessage(error)))
      .finally(() => {
        setLoadingBranches(false);
        setLoadingReceptionists(false);
      });
  }, []);

  const createReceptionist = async () => {
    if (phone.replace(/\D/g, '').length < 9 || branchIds.length === 0) return;
    setCreating(true);
    try {
      const created = await backend.createAdmin({
        phone: phone.trim(),
        role: 'RECEPTIONIST',
        branchIds,
        permissions: [],
      });
      setReceptionists((items) => [created, ...items.filter((item) => item.id !== created.id)]);
      setPhone('');
      setBranchIds(branches.length === 1 ? [branches[0].id] : []);
      toast.success('Đã tạo tài khoản Lễ tân');
    } catch (error) {
      toast.error(apiErrorMessage(error));
    } finally {
      setCreating(false);
    }
  };

  return <Surface className="overflow-hidden">
    <div className="flex flex-col gap-4 border-b px-5 py-4 md:flex-row md:items-center md:justify-between">
      <div>
        <p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">LỄ TÂN</p>
        <h3 className="mt-1 text-xl font-extrabold">Tạo tài khoản lễ tân</h3>
        <p className="mt-1 text-xs text-[#897c81]">Lễ tân đăng nhập bằng số điện thoại, tạo mật khẩu lần đầu và làm việc theo chi nhánh được gán.</p>
      </div>
      <span className="inline-flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-[11px] font-extrabold text-brand-600">
        <UserRoundCheck size={15} />
        Role RECEPTIONIST
      </span>
    </div>
    <div className="grid gap-5 p-5 lg:grid-cols-[minmax(260px,420px)_1fr]">
      <div className="rounded-2xl border border-[#eadfda] bg-[#faf7f5] p-4">
        <Field label="Số điện thoại">
          <Input inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="090 123 4567" />
        </Field>
        <fieldset className="mt-5">
          <legend className="text-[10px] font-extrabold uppercase tracking-[.08em] text-[#75686d]">Chi nhánh làm việc</legend>
          <div className="mt-2 grid gap-2">
            {loadingBranches ? <div className="rounded-xl border bg-white px-3 py-3 text-[12px] font-semibold text-[#817479]">Đang tải chi nhánh...</div> : branches.map((branch) => <label className="flex items-center gap-3 rounded-xl border bg-white p-3 text-sm" key={branch.id}>
              <input type="checkbox" checked={branchIds.includes(branch.id)} onChange={() => setBranchIds((items) => items.includes(branch.id) ? items.filter((id) => id !== branch.id) : [...items, branch.id])} />
              <span><strong>{branch.name}</strong><small className="ml-2 text-[#92858a]">{branch.code}</small></span>
            </label>)}
            {!loadingBranches && !branches.length ? <div className="rounded-xl border bg-white px-3 py-3 text-[12px] font-semibold text-[#817479]">Chưa tải được chi nhánh.</div> : null}
          </div>
        </fieldset>
        <Button className="mt-5 w-full" loading={creating} loadingText="Đang tạo..." disabled={phone.replace(/\D/g, '').length < 9 || branchIds.length === 0} onClick={() => void createReceptionist()}>
          <Plus size={15} />
          Tạo lễ tân
        </Button>
      </div>
      <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-5 text-sm leading-6 text-emerald-900">
        <strong className="block text-[13px]">Quyền sau khi tạo</strong>
        <p className="mt-2">Tài khoản lễ tân có thể đăng nhập web vận hành, xem và thao tác dữ liệu theo chi nhánh được gán. Các quyền nhạy cảm như tạo chi nhánh hoặc cấp Admin vẫn chỉ dành cho Admin có quyền hệ thống.</p>
      </div>
    </div>
    <div className="border-t px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h4 className="font-extrabold">Lễ tân đã tạo</h4>
          <p className="mt-1 text-xs text-[#897c81]">Danh sách tài khoản lễ tân đang hoạt động theo chi nhánh.</p>
        </div>
        <span className="rounded-xl bg-[#f5efec] px-3 py-2 text-[11px] font-extrabold text-[#76696e]">{receptionists.length} tài khoản</span>
      </div>
      <div className="mt-4 overflow-hidden rounded-2xl border border-[#eadfda]">
        {loadingReceptionists ? <div className="bg-white px-4 py-8 text-center text-sm font-semibold text-[#817479]">Đang tải danh sách lễ tân...</div> : receptionists.length ? receptionists.map((item) => {
          const assignedBranches = branches.filter((branch) => item.branchIds.includes(branch.id));
          return <div className="flex flex-col gap-2 border-b bg-white px-4 py-3 last:border-b-0 sm:flex-row sm:items-center sm:justify-between" key={item.id}>
            <div>
              <strong className="text-sm">{item.phone}</strong>
              <p className="mt-1 text-[11px] text-[#887b80]">{assignedBranches.length ? assignedBranches.map((branch) => branch.name).join(', ') : 'Chưa gán chi nhánh'}</p>
            </div>
            <span className="w-fit rounded-full bg-emerald-50 px-3 py-1.5 text-[10px] font-extrabold text-emerald-700">{item.status}</span>
          </div>;
        }) : <div className="bg-white px-4 py-8 text-center text-sm font-semibold text-[#817479]">Chưa có tài khoản lễ tân nào.</div>}
      </div>
    </div>
  </Surface>;
}
