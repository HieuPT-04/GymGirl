import { ArrowRight, Banknote, CalendarCheck2, CreditCard, LoaderCircle, ReceiptText, TrendingDown, TrendingUp, UserPlus, WalletCards, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { Select } from '../components/ui/FormField';
import { useAdminStore } from '../store/AdminStore';
import { packageMeta, type PackageType } from '../types/admin';
import { getMonthPeriods, growthRate, monthKeyFromDate, paymentsInMonth, revenueOf } from '../utils/reporting';
import { formatPaymentDate } from '../utils/payments';
import { backend, type BackendAdminReport, type BackendReportSource, type BackendReportSourceRow } from '../services/api';
import { uniqueScheduleBookings } from '../utils/scheduleViews';
import { currentBusinessDate } from '../utils/week';

const money = (value: number) => `${value.toLocaleString('vi-VN')}đ`;
const compactMoney = (value: number) => value >= 1_000_000 ? `${(value / 1_000_000).toLocaleString('vi-VN', { minimumFractionDigits: value % 1_000_000 === 0 ? 0 : 1, maximumFractionDigits: 1 })} triệu` : money(value);
const packageColors: Record<PackageType, string> = { GROUP_1_5: '#b91f55', SEMI_PRIVATE_1_2: '#ef765f', PRIVATE_1_1: '#5f8f7c' };
const defaultReportMonth = currentBusinessDate().slice(0, 7);
const sourceLabel: Record<BackendReportSource, string> = {
  PAYMENT: 'Phiếu thu',
  CLASS_SESSION: 'Lớp tập',
  BOOKING: 'Booking',
  CUSTOMER_PACKAGE: 'Gói khách hàng',
  SESSION_LEDGER: 'Biến động số buổi',
};
const periodBounds = (month: string) => {
  const [year, number] = month.split('-').map(Number);
  return { from: `${month}-01`, to: `${month}-${String(new Date(year, number, 0).getDate()).padStart(2, '0')}` };
};

export function ReportsPage() {
  const navigate = useNavigate();
  const { customers, packages, payments, scheduleWeekViews } = useAdminStore();
  const bookings = useMemo(
    () => uniqueScheduleBookings(scheduleWeekViews),
    [scheduleWeekViews],
  );
  const periods = useMemo(() => getMonthPeriods(defaultReportMonth, 6), []);
  const [selectedMonth, setSelectedMonth] = useState(defaultReportMonth);
  const [report, setReport] = useState<BackendAdminReport | null>(null);
  const [previousReport, setPreviousReport] = useState<BackendAdminReport | null>(null);
  const [activeBranchId, setActiveBranchId] = useState('');
  const [drillSource, setDrillSource] = useState<BackendReportSource | null>(null);
  const [drillRows, setDrillRows] = useState<BackendReportSourceRow[]>([]);
  const [drillLoading, setDrillLoading] = useState(false);
  const selectedIndex = periods.findIndex((item) => item.key === selectedMonth);
  const previousMonth = periods[selectedIndex - 1]?.key ?? '';
  const monthPayments = paymentsInMonth(payments, selectedMonth);
  const previousPayments = paymentsInMonth(payments, previousMonth);
  const localRevenue = revenueOf(monthPayments);
  const localPreviousRevenue = revenueOf(previousPayments);
  const revenue = report?.revenue.totalRevenueVnd ?? localRevenue;
  const previousRevenue = previousReport?.revenue.totalRevenueVnd ?? localPreviousRevenue;
  const growth = growthRate(revenue, previousRevenue);
  const monthPackages = packages.filter((item) => monthKeyFromDate(item.purchasedAt) === selectedMonth);
  const newCustomers = report?.customers.newCustomers ?? customers.filter((item) => monthKeyFromDate(item.joinedAt) === selectedMonth).length;
  const paymentCount = report?.revenue.paymentCount ?? monthPayments.length;
  const averageOrder = paymentCount ? revenue / paymentCount : 0;
  const cashRevenue = report?.revenue.cashRevenueVnd ?? revenueOf(monthPayments.filter((item) => item.method === 'CASH'));
  const transferRevenue = report?.revenue.bankTransferRevenueVnd ?? revenue - cashRevenue;
  const selectedBookings = bookings.filter((item) => monthKeyFromDate(item.date) === selectedMonth);
  const assignedBookings = selectedBookings.filter((item) => item.status !== 'REGISTERED' && item.status !== 'CANCELLED').length;
  const unassignedBookings = selectedBookings.filter((item) => item.status === 'REGISTERED').length;
  const assignmentRate = report ? Math.round(Number(report.operations.occupancyRate)) : selectedBookings.length ? Math.round((assignedBookings / selectedBookings.length) * 100) : 0;

  useEffect(() => {
    let disposed = false;
    void (async () => {
      try {
        const branch = (await backend.branches()).find((item) => item.status === 'ACTIVE');
        if (!branch) return;
        if (!disposed) setActiveBranchId(branch.id);
        const current = periodBounds(selectedMonth);
        const previous = previousMonth ? periodBounds(previousMonth) : null;
        const [currentReport, priorReport] = await Promise.all([
          backend.report({ branchId: branch.id, ...current }),
          previous ? backend.report({ branchId: branch.id, ...previous }) : Promise.resolve(null),
        ]);
        if (!disposed) { setReport(currentReport); setPreviousReport(priorReport); }
      } catch {
        if (!disposed) { setReport(null); setPreviousReport(null); }
      }
    })();
    return () => { disposed = true; };
  }, [previousMonth, selectedMonth]);

  useEffect(() => {
    if (!drillSource || !activeBranchId) return;
    let disposed = false;
    setDrillLoading(true);
    const bounds = periodBounds(selectedMonth);
    void backend.reportDrillDown({
      branchId: activeBranchId,
      ...bounds,
      source: drillSource,
      limit: '100',
    }).then((rows) => {
      if (!disposed) setDrillRows(rows);
    }).catch(() => {
      if (!disposed) setDrillRows([]);
    }).finally(() => {
      if (!disposed) setDrillLoading(false);
    });
    return () => { disposed = true; };
  }, [activeBranchId, drillSource, selectedMonth]);

  const openSourceRow = (row: BackendReportSourceRow) => {
    const reference = row.referenceId ?? row.id;
    if (row.source === 'CLASS_SESSION') navigate(`/schedule?session=${reference}`);
    else if (row.source === 'BOOKING') navigate(`/schedule?booking=${reference}`);
    else if (row.source === 'PAYMENT') navigate(`/payments?payment=${reference}`);
    else if (row.source === 'CUSTOMER_PACKAGE') navigate(`/packages?package=${reference}`);
    else navigate('/audit');
  };

  const monthlyChart = periods.map((period) => {
    const items = paymentsInMonth(payments, period.key);
    return { month: `${String(period.month).padStart(2, '0')}/${String(period.year).slice(-2)}`, revenue: revenueOf(items), receipts: items.length };
  });

  const packageBreakdown = (Object.keys(packageMeta) as PackageType[]).map((type) => {
    const packageIds = new Set(monthPackages.filter((item) => item.type === type).map((item) => item.id));
    const amount = revenueOf(monthPayments.filter((item) => packageIds.has(item.packageId)));
    return { type, name: packageMeta[type].shortName, amount, count: packageIds.size, share: revenue ? Math.round((amount / revenue) * 100) : 0 };
  });

  const currentPeriod = periods.find((item) => item.key === selectedMonth);
  const kpis: Array<{ label: string; value: string; note: string; icon: typeof Banknote; positive: boolean; source: BackendReportSource }> = [
    { label: 'Doanh thu trong tháng', value: compactMoney(revenue), note: growth === null ? 'Chưa có dữ liệu tháng trước' : `${growth >= 0 ? '+' : ''}${growth.toFixed(1)}% so với tháng trước`, icon: Banknote, positive: growth === null || growth >= 0, source: 'PAYMENT' },
    { label: 'Gói đã bán', value: String(report?.revenue.newPackageCount ?? monthPayments.length), note: `${newCustomers} khách mới đã kích hoạt`, icon: ReceiptText, positive: true, source: 'CUSTOMER_PACKAGE' },
    { label: 'Giá trị trung bình', value: compactMoney(averageOrder), note: 'Mỗi phiếu thu đủ 100%', icon: WalletCards, positive: true, source: 'PAYMENT' },
    { label: 'Công suất lớp', value: `${assignmentRate}%`, note: report ? `${report.operations.occupiedSlots}/${report.operations.totalCapacity} chỗ đã dùng` : `${assignedBookings} đã xếp · ${unassignedBookings} chờ xếp`, icon: CalendarCheck2, positive: report ? report.operations.occupiedSlots > 0 : unassignedBookings === 0, source: 'CLASS_SESSION' },
  ];

  return <div className="space-y-5">
    <PageHeader eyebrow="BÁO CÁO & THỐNG KÊ" title="Doanh thu và vận hành" compact actions={<label className="block"><span className="sr-only">Chọn tháng báo cáo</span><Select aria-label="Chọn tháng báo cáo" className="!mt-0 min-w-[190px] bg-white font-bold" value={selectedMonth} onChange={(event) => setSelectedMonth(event.target.value)}>{[...periods].reverse().map((period) => <option value={period.key} key={period.key}>{period.label}</option>)}</Select></label>} />

    <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{kpis.map(({ icon: Icon, ...item }) => <button className="text-left" onClick={() => setDrillSource(item.source)} key={item.label}><Surface className="group relative h-full overflow-hidden p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_16px_36px_rgba(73,45,55,.1)]"><span className="absolute -right-8 -top-10 size-28 rounded-full bg-brand-50" /><div className="relative flex items-start justify-between gap-4"><span className="grid size-10 place-items-center rounded-xl bg-brand-50 text-brand-500"><Icon size={18} /></span>{item.label === 'Doanh thu trong tháng' && growth !== null ? <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[10px] font-extrabold ${item.positive ? 'bg-emerald-50 text-emerald-700' : 'bg-orange-50 text-orange-700'}`}>{item.positive ? <TrendingUp size={12} /> : <TrendingDown size={12} />}{Math.abs(growth).toFixed(1)}%</span> : <ArrowRight className="text-[#b9aeb2] transition group-hover:translate-x-0.5 group-hover:text-brand-500" size={17} />}</div><strong className="relative mt-5 block text-[28px] tracking-[-.04em]">{item.value}</strong><p className="relative mt-1 text-[12px] font-bold text-[#5f5358]">{item.label}</p><small className={`relative mt-2 block text-[11px] ${item.positive ? 'text-emerald-700' : 'text-orange-700'}`}>{item.note}</small></Surface></button>)}</section>

    {drillSource ? <Surface className="overflow-hidden"><div className="flex items-center justify-between gap-4 border-b px-5 py-4 md:px-6"><div><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">DỮ LIỆU NGUỒN</p><h3 className="mt-1 text-lg font-extrabold">{sourceLabel[drillSource]} · {currentPeriod?.label}</h3></div><button aria-label="Đóng dữ liệu chi tiết" className="grid size-9 place-items-center rounded-xl border text-[#786c70] transition hover:bg-brand-50 hover:text-brand-500" onClick={() => setDrillSource(null)}><X size={16} /></button></div>{drillLoading ? <div className="grid min-h-40 place-items-center"><LoaderCircle className="animate-spin text-brand-500" /></div> : <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-[12px]"><thead className="bg-[#faf7f5] text-[9px] font-extrabold tracking-[.13em] text-[#8a7d82]"><tr><th className="px-5 py-3">THỜI ĐIỂM</th><th className="px-5 py-3">MÃ DỮ LIỆU</th><th className="px-5 py-3">TRẠNG THÁI</th><th className="px-5 py-3 text-right">GIÁ TRỊ</th><th className="px-5 py-3 text-right">THAO TÁC</th></tr></thead><tbody>{drillRows.length ? drillRows.map((row) => <tr className="border-t" key={`${row.source}-${row.id}`}><td className="px-5 py-3.5 font-semibold">{new Date(row.occurredAt).toLocaleString('vi-VN')}</td><td className="px-5 py-3.5 font-mono text-[10px] text-[#75696d]">{row.id.slice(0, 12)}…</td><td className="px-5 py-3.5 font-bold text-brand-600">{row.status}</td><td className="px-5 py-3.5 text-right font-extrabold">{row.amountVnd == null ? '—' : money(row.amountVnd)}</td><td className="px-5 py-3.5 text-right"><button className="inline-flex items-center gap-1.5 font-extrabold text-brand-600 hover:text-brand-700" onClick={() => openSourceRow(row)}>Mở nghiệp vụ <ArrowRight size={13} /></button></td></tr>) : <tr><td className="px-5 py-12 text-center text-[#94878c]" colSpan={5}>Không có dữ liệu trong kỳ đã chọn.</td></tr>}</tbody></table></div>}</Surface> : null}

    <section className="grid gap-4 xl:grid-cols-[1.45fr_.75fr]">
      <Surface className="p-5 md:p-6"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">DOANH THU 6 THÁNG</p><h3 className="mt-2 text-xl font-extrabold">Xu hướng phiếu thu</h3><p className="mt-1 text-[11px] text-[#8b7e83]">Đơn vị trên trục: triệu đồng</p></div><div className="text-right"><strong className="text-lg">{money(payments.reduce((sum, item) => sum + item.amount, 0))}</strong><small className="block text-[10px] text-[#8b7e83]">Tổng doanh thu toàn kỳ</small></div></div><div className="mt-5 h-[300px]"><ResponsiveContainer width="100%" height="100%"><AreaChart data={monthlyChart} margin={{ top: 8, right: 8, left: -10, bottom: 0 }}><defs><linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#b91f55" stopOpacity={0.28} /><stop offset="100%" stopColor="#b91f55" stopOpacity={0.02} /></linearGradient></defs><CartesianGrid strokeDasharray="4 5" vertical={false} stroke="#eee5e1" /><XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: '#85787d', fontSize: 11 }} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#9a8e92', fontSize: 10 }} tickFormatter={(value) => `${Number(value) / 1_000_000}`} /><Tooltip formatter={(value) => [money(Number(value)), 'Doanh thu']} labelFormatter={(label) => `Tháng ${label}`} contentStyle={{ borderRadius: 14, border: '1px solid #eadfda', boxShadow: '0 10px 30px rgba(50,30,38,.08)', fontSize: 12 }} /><Area type="monotone" dataKey="revenue" stroke="#b91f55" strokeWidth={3} fill="url(#revenueGradient)" activeDot={{ r: 5, fill: '#b91f55', stroke: '#fff', strokeWidth: 3 }} /></AreaChart></ResponsiveContainer></div></Surface>

      <Surface className="p-5 md:p-6"><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">CƠ CẤU DOANH THU</p><h3 className="mt-2 text-xl font-extrabold">Theo loại gói</h3><div className="mt-6 space-y-5">{packageBreakdown.map((item) => <div key={item.type}><div className="flex items-end justify-between gap-3"><div><strong className="text-[13px]">{item.name}</strong><p className="mt-1 text-[10px] text-[#91848a]">{item.count} gói đã bán</p></div><div className="text-right"><strong className="text-[13px]">{compactMoney(item.amount)}</strong><p className="mt-1 text-[10px] text-[#91848a]">{item.share}% doanh thu</p></div></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-[#f1e8e5]"><div className="h-full rounded-full transition-all" style={{ width: `${item.share}%`, backgroundColor: packageColors[item.type] }} /></div></div>)}</div></Surface>
    </section>

    <section className="grid gap-4 xl:grid-cols-[.72fr_1.28fr]">
      <Surface className="p-5 md:p-6"><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">DÒNG TIỀN {currentPeriod?.label.toUpperCase()}</p><h3 className="mt-2 text-xl font-extrabold">Phương thức thu</h3><div className="mt-6 overflow-hidden rounded-full bg-[#f0e7e4]"><div className="flex h-3"><span className="bg-brand-500" style={{ width: `${revenue ? (transferRevenue / revenue) * 100 : 0}%` }} /><span className="bg-[#5f8f7c]" style={{ width: `${revenue ? (cashRevenue / revenue) * 100 : 0}%` }} /></div></div><div className="mt-5 grid gap-3"><div className="flex items-center gap-3 rounded-2xl bg-brand-50/70 p-3"><span className="grid size-9 place-items-center rounded-xl bg-white text-brand-500"><CreditCard size={16} /></span><div className="flex-1"><strong className="text-[12px]">Chuyển khoản</strong><small className="block text-[10px] text-[#8a7d82]">{monthPayments.filter((item) => item.method === 'TRANSFER').length} phiếu</small></div><strong className="text-[13px]">{compactMoney(transferRevenue)}</strong></div><div className="flex items-center gap-3 rounded-2xl bg-emerald-50/70 p-3"><span className="grid size-9 place-items-center rounded-xl bg-white text-emerald-700"><Banknote size={16} /></span><div className="flex-1"><strong className="text-[12px]">Tiền mặt</strong><small className="block text-[10px] text-[#8a7d82]">{monthPayments.filter((item) => item.method === 'CASH').length} phiếu</small></div><strong className="text-[13px]">{compactMoney(cashRevenue)}</strong></div></div></Surface>

      <Surface className="overflow-hidden"><div className="flex items-center justify-between border-b px-5 py-4 md:px-6"><div><p className="text-[9px] font-extrabold tracking-[.17em] text-brand-500">PHIẾU THU TRONG THÁNG</p><h3 className="mt-1 text-lg font-extrabold">Giao dịch mới nhất</h3></div><span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-2 text-[10px] font-extrabold text-emerald-700"><UserPlus size={13} /> {newCustomers} khách mới</span></div><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-left text-[12px]"><thead className="bg-[#faf7f5] text-[9px] font-extrabold tracking-[.13em] text-[#8a7d82]"><tr><th className="px-5 py-3">NGÀY</th><th className="px-5 py-3">KHÁCH HÀNG</th><th className="px-5 py-3">LOẠI GÓI</th><th className="px-5 py-3 text-right">SỐ TIỀN</th></tr></thead><tbody>{monthPayments.length ? [...monthPayments].reverse().map((payment) => { const customer = customers.find((item) => item.id === payment.customerId); const pkg = packages.find((item) => item.id === payment.packageId); return <tr className="border-t" key={payment.id}><td className="px-5 py-3.5 font-semibold text-[#766a6f]">{formatPaymentDate(payment.createdAt)}</td><td className="px-5 py-3.5"><strong>{customer?.name ?? '—'}</strong><small className="block text-[#94878c]">{customer?.code}</small></td><td className="px-5 py-3.5">{pkg ? packageMeta[pkg.type].shortName : '—'}</td><td className="px-5 py-3.5 text-right font-extrabold">{money(payment.amount)}</td></tr> }) : <tr><td className="px-5 py-12 text-center text-[#94878c]" colSpan={4}>Chưa có phiếu thu trong tháng này.</td></tr>}</tbody></table></div></Surface>
    </section>
  </div>;
}
