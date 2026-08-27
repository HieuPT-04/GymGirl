import { ArrowRight, CalendarClock, HeartHandshake, LoaderCircle, PauseCircle, PhoneCall, PlayCircle, RefreshCw, ShieldAlert, ShieldCheck, TrendingUp, UserCheck, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button } from '../components/ui/Button';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { Field, SearchInput, Select, Textarea } from '../components/ui/FormField';
import { StatusBadge } from '../components/ui/StatusBadge';
import { apiErrorMessage, backend, type BackendRetentionCase, type BackendRetentionDashboard, type FollowUpResult, type FollowUpType, type RetentionRiskLevel, type RetentionRiskType } from '../services/api';
import { useAdminStore } from '../store/AdminStore';
import { packageMeta, type CustomerPackage } from '../types/admin';
import { canUsePackage } from '../utils/payments';

const riskLabels: Record<RetentionRiskLevel, string> = {
  CRITICAL: 'CRITICAL',
  HIGH: 'HIGH',
  MEDIUM: 'MEDIUM',
  LOW: 'LOW',
};
const riskTone: Record<RetentionRiskLevel, string> = {
  CRITICAL: 'bg-red-50 text-red-700 ring-red-100',
  HIGH: 'bg-orange-50 text-orange-700 ring-orange-100',
  MEDIUM: 'bg-amber-50 text-amber-700 ring-amber-100',
  LOW: 'bg-emerald-50 text-emerald-700 ring-emerald-100',
};
const riskReasonLabels: Record<RetentionRiskType, string> = {
  INACTIVE: 'Không tập',
  LOW_SESSION: 'Còn ít buổi',
  EXPIRING_SOON: 'Sắp hết hạn',
  LOW_RATING: 'Đánh giá thấp',
  FREQUENT_CANCELLATION: 'Hủy nhiều',
  NO_SHOW: 'No-show',
  EXPIRED_NOT_RENEWED: 'Chưa gia hạn',
};
const followUpResultLabels: Record<FollowUpResult, string> = {
  CONTACTED: 'Đã liên hệ',
  CALL_BACK: 'Hẹn gọi lại',
  INTERESTED: 'Đang cân nhắc',
  RENEWED: 'Đồng ý gia hạn',
  NOT_INTERESTED: 'Không gia hạn',
  NO_RESPONSE: 'Không phản hồi',
};
const followUpTypeLabels: Record<FollowUpType, string> = {
  CALL: 'Gọi điện',
  IN_PERSON: 'Trực tiếp',
  ZALO: 'Zalo',
  OTHER: 'Khác',
};
const dateTime = (value?: string | null) => value ? new Date(value).toLocaleString('vi-VN') : '—';
const dateOnly = (value?: string | null) => value ? new Date(value).toLocaleDateString('vi-VN') : '—';
const money = (value: number) => `${value.toLocaleString('vi-VN')}đ`;
const packageStatusLabel: Record<CustomerPackage['status'], string> = {
  ACTIVE: 'Đang tập',
  PAUSED: 'Bảo lưu',
  AWAITING_ASSESSMENT: 'Chờ đánh giá',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
};

function PackageProgressSection() {
  const { packages, customers, setPackageStatus } = useAdminStore();
  const [packageSearch, setPackageSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CustomerPackage['status'] | 'ALL'>('ALL');
  const [page, setPage] = useState(1);
  const [updatingPackageId, setUpdatingPackageId] = useState<string | null>(null);
  const customerById = useMemo(() => new Map(customers.map((customer) => [customer.id, customer])), [customers]);
  const keyword = packageSearch.trim().toLocaleLowerCase('vi');
  const trackedPackages = packages
    .filter((item) => {
      const customer = customerById.get(item.customerId);
      const searchable = `${customer?.name ?? ''} ${customer?.code ?? ''} ${customer?.phone ?? ''} ${packageMeta[item.type]?.name ?? item.type}`.toLocaleLowerCase('vi');
      return (!keyword || searchable.includes(keyword)) && (statusFilter === 'ALL' || item.status === statusFilter);
    })
    .sort((left, right) => right.purchasedAt.localeCompare(left.purchasedAt));
  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(trackedPackages.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedPackages = trackedPackages.slice((safePage - 1) * pageSize, safePage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [packageSearch, statusFilter]);

  const updateStatus = async (id: string, status: CustomerPackage['status']) => {
    if (updatingPackageId) return;
    setUpdatingPackageId(id);
    try {
      await setPackageStatus(id, status);
    } finally {
      setUpdatingPackageId(null);
    }
  };

  return <Surface className="overflow-hidden">
    <div className="flex flex-col gap-4 border-b p-5 xl:flex-row xl:items-center xl:justify-between">
      <div><h3 className="font-extrabold">Theo dõi tiến trình gói khách hàng</h3><p className="mt-1 text-[12px] text-[#897c81]">{trackedPackages.length} gói phù hợp · theo dõi quyền tập, buổi đã tập và lịch sắp tới.</p></div>
      <div className="flex w-full flex-col gap-2 sm:flex-row xl:w-auto xl:shrink-0">
        <SearchInput className="sm:w-72" value={packageSearch} onChange={(event) => setPackageSearch(event.target.value)} onClear={() => setPackageSearch('')} placeholder="Tìm khách..." />
        <Select className="!mt-0 sm:w-44" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as CustomerPackage['status'] | 'ALL')}><option value="ALL">Tất cả</option>{Object.entries(packageStatusLabel).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</Select>
      </div>
    </div>
    <div className="overflow-x-auto"><table className="w-full min-w-[960px] text-left text-[13px]"><thead className="bg-[#faf7f5] text-[9px] font-extrabold tracking-[.13em] text-[#8d8185]"><tr>{['KHÁCH', 'GÓI ĐANG DÙNG', 'TIẾN TRÌNH TẬP', 'GIÁ ĐÃ THU', 'QUYỀN TẬP', 'TRẠNG THÁI', 'THAO TÁC'].map((x) => <th className="px-5 py-3" key={x}>{x}</th>)}</tr></thead><tbody>{pagedPackages.map((item) => { const customer = customerById.get(item.customerId); const canTrain = canUsePackage(item) && customer?.status === 'ACTIVE'; const progress = Math.min(100, item.totalSessions ? item.completedSessions / item.totalSessions * 100 : 0); return <tr className="border-t transition hover:bg-brand-50/20" key={item.id}><td className="px-5 py-4 font-bold">{customer?.name}<small className="mt-0.5 block font-normal text-[#91858a]">{customer?.code} · {customer?.phone}</small></td><td className="px-5 py-4 font-semibold">{packageMeta[item.type]?.shortName ?? item.type}</td><td className="px-5 py-4"><div className="min-w-[190px]"><div className="flex items-center justify-between gap-3"><strong>{item.completedSessions}/{item.totalSessions} buổi</strong>{item.reservedSessions > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand-500" title="Số buổi đã đặt nhưng chưa hoàn thành"><CalendarClock size={12} /> {item.reservedSessions} lịch sắp tới</span>}</div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eee5e2]"><span className="block h-full rounded-full bg-gradient-to-r from-brand-500 to-[#dc4775]" style={{ width: `${progress}%` }} /></div></div></td><td className="px-5 py-4"><strong>{money(item.salePrice)}</strong></td><td className="px-5 py-4">{canTrain ? <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700"><ShieldCheck size={15} /> Được tập</span> : <span className="text-[11px] font-semibold text-[#82757a]">Tạm dừng</span>}</td><td className="px-5 py-4"><StatusBadge tone={item.status === 'ACTIVE' ? 'success' : item.status === 'AWAITING_ASSESSMENT' ? 'berry' : 'neutral'}>{packageStatusLabel[item.status]}</StatusBadge></td><td className="px-5 py-4">{item.status === 'ACTIVE' && <Button variant="secondary" disabled={Boolean(updatingPackageId)} loading={updatingPackageId === item.id} loadingText="Đang bảo lưu…" onClick={() => void updateStatus(item.id, 'PAUSED')}><PauseCircle size={15} /> Bảo lưu</Button>}{item.status === 'PAUSED' && <Button disabled={Boolean(updatingPackageId)} loading={updatingPackageId === item.id} loadingText="Đang kích hoạt…" onClick={() => void updateStatus(item.id, 'ACTIVE')}><PlayCircle size={15} /> Kích hoạt</Button>}</td></tr>; })}</tbody></table></div>
    {!pagedPackages.length ? <EmptyState title="Không tìm thấy gói khách hàng" description="Thử đổi từ khóa hoặc bộ lọc trạng thái." /> : null}
    {totalPages > 1 ? <div className="flex items-center justify-between border-t px-5 py-3"><span className="text-[11px] font-semibold text-[#8b7e83]">Trang {safePage}/{totalPages}</span><div className="flex gap-2"><Button variant="secondary" className="!min-h-9 !px-3" disabled={safePage <= 1} onClick={() => setPage(safePage - 1)}>Trước</Button><Button variant="secondary" className="!min-h-9 !px-3" disabled={safePage >= totalPages} onClick={() => setPage(safePage + 1)}>Sau</Button></div></div> : null}
  </Surface>;
}

export function RetentionPage() {
  const [branchId, setBranchId] = useState('');
  const [data, setData] = useState<BackendRetentionDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [riskLevel, setRiskLevel] = useState('');
  const [riskReason, setRiskReason] = useState('');
  const [packageStatus, setPackageStatus] = useState('');
  const [followUpStatus, setFollowUpStatus] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<BackendRetentionCase | null>(null);
  const [followUpCase, setFollowUpCase] = useState<BackendRetentionCase | null>(null);
  const [toast, setToast] = useState('');
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<{ type: FollowUpType; result: FollowUpResult; note: string; nextFollowUpAt: string }>({
    type: 'CALL',
    result: 'CONTACTED',
    note: '',
    nextFollowUpAt: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const activeBranch = branchId || (await backend.branches()).find((item) => item.status === 'ACTIVE')?.id || '';
      if (!activeBranch) throw new Error('Chưa có chi nhánh ACTIVE để xem CRM.');
      setBranchId(activeBranch);
      setData(await backend.retentionDashboard(activeBranch));
    } catch (err) {
      setError(apiErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  const rows = useMemo(() => {
    const search = query.trim().toLocaleLowerCase('vi');
    return (data?.cases ?? []).filter((item) => {
      const matchesSearch = !search || `${item.customerName} ${item.phone} ${item.customerCode}`.toLocaleLowerCase('vi').includes(search);
      const matchesRisk = !riskLevel || item.riskLevel === riskLevel;
      const matchesReason = !riskReason || item.risks.some((risk) => risk.type === riskReason);
      const matchesPackage = !packageStatus || item.packageStatus === packageStatus;
      const matchesFollowUp = !followUpStatus || item.followUpStatus === followUpStatus;
      return matchesSearch && matchesRisk && matchesReason && matchesPackage && matchesFollowUp;
    });
  }, [data?.cases, followUpStatus, packageStatus, query, riskLevel, riskReason]);

  useEffect(() => {
    setPage(0);
  }, [followUpStatus, packageStatus, query, riskLevel, riskReason]);

  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const pagedRows = rows.slice(page * pageSize, page * pageSize + pageSize);

  const openDetail = async (item: BackendRetentionCase) => {
    setSelected(item);
    try {
      setSelected(await backend.retentionCase(item.id));
    } catch {
      setSelected(item);
    }
  };

  const submitFollowUp = async () => {
    if (!followUpCase) return;
    setSaving(true);
    try {
      await backend.createRetentionFollowUp(followUpCase.id, {
        type: form.type,
        result: form.result,
        note: form.note,
        nextFollowUpAt: form.nextFollowUpAt ? new Date(form.nextFollowUpAt).toISOString() : null,
      });
      setFollowUpCase(null);
      setForm({ type: 'CALL', result: 'CONTACTED', note: '', nextFollowUpAt: '' });
      setToast('Đã lưu chăm sóc khách hàng.');
      await load();
    } catch (err) {
      setToast(apiErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const kpis = data?.kpis;

  return <div className="space-y-5">
    <PageHeader
      eyebrow="CRM / GIỮ CHÂN KHÁCH HÀNG"
      title="Ưu tiên khách cần chăm sóc"
      description="Phân tích dữ liệu tập luyện, booking và gói hiện tại để phát hiện khách có nguy cơ rời Gym."
      compact
      actions={<button className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e1d7d2] bg-white px-4 text-[12px] font-extrabold text-[#5f5358] shadow-sm transition hover:border-brand-200 hover:text-brand-600" onClick={() => void load()}><RefreshCw size={15} />Tải lại</button>}
    />

    {toast ? <div className="fixed right-6 top-6 z-50 rounded-2xl border border-brand-100 bg-white px-4 py-3 text-[12px] font-bold text-brand-600 shadow-[0_18px_48px_rgba(60,35,44,.18)]">{toast}</div> : null}

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {[
        { label: 'Retention Rate', value: `${kpis?.retentionRate ?? 0}%`, note: 'Rule-based MVP', icon: TrendingUp },
        { label: 'Khách có nguy cơ', value: String(kpis?.atRiskCustomers ?? 0), note: 'Đang mở case', icon: ShieldAlert },
        { label: 'Còn ít buổi', value: String(kpis?.expiringSoon ?? 0), note: 'Dùng thay expiry ngày', icon: CalendarClock },
        { label: 'Đã gia hạn tháng này', value: String(kpis?.renewedThisMonth ?? 0), note: 'Theo package hiện có', icon: UserCheck },
        { label: 'Churn', value: String(kpis?.churned ?? 0), note: 'Case đã churn', icon: HeartHandshake },
      ].map(({ icon: Icon, ...item }) => <Surface className="relative overflow-hidden p-5" key={item.label}><span className="absolute -right-8 -top-10 size-28 rounded-full bg-brand-50" /><div className="relative flex items-center justify-between"><span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-500"><Icon size={18} /></span></div><strong className="relative mt-5 block text-[28px] tracking-[-.04em]">{item.value}</strong><p className="relative mt-1 text-[12px] font-bold text-[#5f5358]">{item.label}</p><small className="relative mt-2 block text-[11px] text-[#8b7e83]">{item.note}</small></Surface>)}
    </section>

    <Surface className="p-4 md:p-5">
      <div className="grid gap-3 xl:grid-cols-[minmax(220px,1fr)_150px_180px_160px_210px]">
        <SearchInput value={query} onChange={(event) => setQuery(event.target.value)} onClear={() => setQuery('')} placeholder="Tìm tên, số điện thoại, mã khách..." />
        <Select className="!mt-0" value={riskLevel} onChange={(event) => setRiskLevel(event.target.value)}><option value="">Tất cả risk</option><option value="CRITICAL">Critical</option><option value="HIGH">High</option><option value="MEDIUM">Medium</option><option value="LOW">Low</option></Select>
        <Select className="!mt-0" value={riskReason} onChange={(event) => setRiskReason(event.target.value)}><option value="">Tất cả lý do</option>{Object.entries(riskReasonLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</Select>
        <Select className="!mt-0" value={packageStatus} onChange={(event) => setPackageStatus(event.target.value)}><option value="">Tất cả gói</option><option value="ACTIVE">Active</option><option value="PAUSED">Paused</option><option value="AWAITING_ASSESSMENT">Hết buổi</option><option value="COMPLETED">Completed</option></Select>
        <Select className="!mt-0" value={followUpStatus} onChange={(event) => setFollowUpStatus(event.target.value)}><option value="">Tất cả CSKH</option>{['Chưa liên hệ', ...Object.values(followUpResultLabels)].map((item) => <option value={item} key={item}>{item}</option>)}</Select>
      </div>
    </Surface>

    <Surface className="overflow-hidden">
      {loading ? <div className="grid min-h-72 place-items-center"><div className="text-center"><LoaderCircle className="mx-auto animate-spin text-brand-500" /><p className="mt-3 text-[12px] font-semibold text-[#817479]">Đang phân tích retention risk...</p></div></div> : error ? <EmptyState title="Không tải được CRM Retention" description={error} /> : rows.length === 0 ? <EmptyState title="Hiện không có khách hàng nào cần ưu tiên chăm sóc." description="Thử đổi bộ lọc hoặc tải lại dữ liệu vận hành mới nhất." /> : <><div className="overflow-x-auto"><table className="ui-table w-full min-w-[1120px] text-left"><thead><tr><th>Khách hàng</th><th>Gói hiện tại</th><th>Risk</th><th>Lý do</th><th>PT</th><th>Hết hạn</th><th>Lần tập cuối</th><th>Trạng thái CSKH</th><th className="text-right">Action</th></tr></thead><tbody>{pagedRows.map((item) => <tr key={item.id}><td><strong className="block text-[13px]">{item.customerName}</strong><small className="text-[11px] text-[#8b7e83]">{item.customerCode} · {item.phone}</small></td><td><strong className="block text-[12px]">{item.packageName}</strong><small className="text-[11px] text-[#8b7e83]">{item.completedSessions}/{item.totalSessions} buổi</small></td><td><span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-extrabold ring-1 ${riskTone[item.riskLevel]}`}>{riskLabels[item.riskLevel]} · {item.riskScore}</span></td><td><div className="flex max-w-[220px] flex-wrap gap-1.5">{item.risks.slice(0, 3).map((risk) => <span className="rounded-lg bg-[#f6efec] px-2 py-1 text-[10px] font-bold text-[#6c5f64]" key={risk.id}>{risk.label}</span>)}</div></td><td className="font-semibold">{item.coachName ?? '—'}</td><td>{dateOnly(item.expiresAt)}</td><td>{dateOnly(item.lastCheckInAt)}</td><td><span className="rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-extrabold text-brand-600">{item.followUpStatus}</span></td><td className="text-right"><div className="inline-flex gap-2"><button className="rounded-xl border px-3 py-2 text-[11px] font-extrabold text-[#65585d] hover:bg-[#faf7f5]" onClick={() => void openDetail(item)}>Chi tiết</button><button className="inline-flex items-center gap-1.5 rounded-xl bg-brand-500 px-3 py-2 text-[11px] font-extrabold text-white shadow-sm hover:bg-brand-600" onClick={() => setFollowUpCase(item)}><PhoneCall size={13} />Chăm sóc</button></div></td></tr>)}</tbody></table></div><div className="flex items-center justify-between border-t px-5 py-3 text-[11px] font-bold text-[#75686d]"><span>Hiển thị {page * pageSize + 1}-{Math.min(rows.length, page * pageSize + pageSize)} / {rows.length}</span><div className="flex gap-2"><button className="rounded-lg border px-3 py-1.5 disabled:opacity-40" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>Trước</button><span className="rounded-lg bg-[#f6efec] px-3 py-1.5">{page + 1}/{totalPages}</span><button className="rounded-lg border px-3 py-1.5 disabled:opacity-40" disabled={page >= totalPages - 1} onClick={() => setPage((current) => Math.min(totalPages - 1, current + 1))}>Sau</button></div></div></>}
    </Surface>

    <PackageProgressSection />

    {selected ? <div className="fixed inset-0 z-40 flex justify-end bg-ink/35 backdrop-blur-sm" onClick={() => setSelected(null)}><aside className="h-full w-full max-w-[520px] overflow-y-auto bg-[#faf7f5] p-5 shadow-[-20px_0_60px_rgba(45,28,36,.18)]" onClick={(event) => event.stopPropagation()}><div className="flex items-start justify-between gap-4"><div><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">CUSTOMER RETENTION</p><h3 className="mt-1 text-2xl font-extrabold">{selected.customerName}</h3><p className="mt-1 text-[12px] font-semibold text-[#817479]">{selected.phone}</p></div><button className="grid size-10 place-items-center rounded-xl border bg-white text-[#75686d]" onClick={() => setSelected(null)}><X size={16} /></button></div><div className="mt-5 grid gap-3">{[['Current Package', selected.packageName], ['PT', selected.coachName ?? '—'], ['Status', selected.status], ['Sessions', `${selected.completedSessions}/${selected.totalSessions} · còn ${selected.remainingSessions}`], ['Last check-in', dateTime(selected.lastCheckInAt)], ['30 ngày gần nhất', `${selected.checkInsLast30Days ?? 0} tập · ${selected.cancelledBookingsLast30Days ?? 0} hủy · ${selected.noShowBookingsLast30Days ?? 0} no-show`]].map(([label, value]) => <Surface className="p-4" key={label}><p className="text-[9px] font-extrabold uppercase tracking-[.12em] text-[#9a8d92]">{label}</p><strong className="mt-1 block text-[14px]">{value}</strong></Surface>)}</div><Surface className="mt-4 p-5"><div className="flex items-center justify-between"><div><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">RISK ANALYSIS</p><h4 className="mt-1 text-xl font-extrabold">{selected.riskScore}/100</h4></div><span className={`rounded-full px-3 py-1.5 text-[11px] font-extrabold ring-1 ${riskTone[selected.riskLevel]}`}>{selected.riskLevel}</span></div><div className="mt-4 space-y-2">{selected.risks.map((risk) => <div className="flex items-center justify-between rounded-xl bg-[#faf4f1] px-3 py-2" key={risk.id}><span className="text-[12px] font-bold text-[#5f5358]">{risk.label}</span><strong className="text-[12px] text-brand-600">+{risk.score}</strong></div>)}</div></Surface><Surface className="mt-4 overflow-hidden"><div className="border-b px-5 py-4"><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">FOLLOW-UP TIMELINE</p></div>{selected.followUps.length ? selected.followUps.map((item) => <div className="border-b px-5 py-4 last:border-0" key={item.id}><div className="flex items-center justify-between gap-3"><strong className="text-[12px]">{dateTime(item.createdAt)}</strong><span className="rounded-full bg-brand-50 px-2 py-1 text-[10px] font-extrabold text-brand-600">{followUpTypeLabels[item.type]}</span></div><p className="mt-2 text-[12px] font-semibold text-[#65585d]">{followUpResultLabels[item.result]}</p>{item.note ? <p className="mt-1 text-[12px] text-[#817479]">{item.note}</p> : null}</div>) : <EmptyState title="Chưa có lịch sử chăm sóc" description="Mỗi lần nhân viên chăm sóc sẽ tạo một dòng timeline mới." />}</Surface></aside></div> : null}

    {followUpCase ? <div className="fixed inset-0 z-50 grid place-items-center bg-ink/40 p-4 backdrop-blur-sm" onClick={() => setFollowUpCase(null)}><div className="w-full max-w-[520px] rounded-2xl border bg-white p-5 shadow-[0_24px_70px_rgba(45,28,36,.24)]" onClick={(event) => event.stopPropagation()}><div className="flex items-start justify-between gap-3"><div><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">GHI NHẬN CSKH</p><h3 className="mt-1 text-xl font-extrabold">{followUpCase.customerName}</h3></div><button className="grid size-9 place-items-center rounded-xl border text-[#75686d]" onClick={() => setFollowUpCase(null)}><X size={15} /></button></div><div className="mt-5 grid gap-4"><Field label="Loại"><Select value={form.type} onChange={(event) => setForm((current) => ({ ...current, type: event.target.value as FollowUpType }))}>{Object.entries(followUpTypeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</Select></Field><Field label="Kết quả"><Select value={form.result} onChange={(event) => setForm((current) => ({ ...current, result: event.target.value as FollowUpResult }))}>{Object.entries(followUpResultLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</Select></Field><Field label="Ghi chú"><Textarea value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} placeholder="Khách nói đang bận, hẹn gọi lại..." /></Field><Field label="Ngày follow-up tiếp theo"><input className="mt-1.5 h-10 w-full rounded-xl border border-[#ddd2cd] bg-white px-3 text-[12px] font-semibold" type="datetime-local" value={form.nextFollowUpAt} onChange={(event) => setForm((current) => ({ ...current, nextFollowUpAt: event.target.value }))} /></Field></div><div className="mt-5 flex justify-end gap-2"><button className="rounded-xl border px-4 py-2 text-[12px] font-extrabold text-[#65585d]" onClick={() => setFollowUpCase(null)}>Hủy</button><button className="inline-flex items-center gap-2 rounded-xl bg-brand-500 px-4 py-2 text-[12px] font-extrabold text-white hover:bg-brand-600 disabled:opacity-50" disabled={saving} onClick={() => void submitFollowUp()}>{saving ? <LoaderCircle className="animate-spin" size={14} /> : <ArrowRight size={14} />}Lưu chăm sóc</button></div></div></div> : null}
  </div>;
}
