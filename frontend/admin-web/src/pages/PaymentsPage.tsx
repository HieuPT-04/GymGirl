import { ArrowDownUp, Banknote, CreditCard, ReceiptText, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Select } from '../components/ui/FormField';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import { packageMeta } from '../types/admin';
import { formatPaymentDate, paymentDateNumber } from '../utils/payments';

const money = (value: number) => `${value.toLocaleString('vi-VN')}đ`;

export function PaymentsPage() {
  const { payments, packages, customers } = useAdminStore();
  const [searchParams] = useSearchParams();
  const targetPaymentId = searchParams.get('payment');
  const [sortDirection, setSortDirection] = useState<'DESC' | 'ASC'>('DESC');
  const revenue = payments.reduce((sum, item) => sum + item.amount, 0);
  const cash = payments.filter((item) => item.method === 'CASH').reduce((sum, item) => sum + item.amount, 0);
  const transfer = revenue - cash;
  const sortedPayments = [...payments].sort((a, b) => {
    if (a.id === targetPaymentId) return -1;
    if (b.id === targetPaymentId) return 1;
    const byDate = paymentDateNumber(a.createdAt) - paymentDateNumber(b.createdAt);
    if (byDate !== 0) return sortDirection === 'ASC' ? byDate : -byDate;
    return sortDirection === 'ASC' ? a.id.localeCompare(b.id) : b.id.localeCompare(a.id);
  });

  const stats = [
    { label: 'Tổng đã thu', value: money(revenue), icon: Banknote, tone: 'text-emerald-700 bg-[#e9f5ef]' },
    { label: 'Chuyển khoản', value: money(transfer), icon: CreditCard, tone: 'text-brand-500 bg-brand-50' },
    { label: 'Tiền mặt', value: money(cash), icon: ReceiptText, tone: 'text-[#986845] bg-[#f7eee7]' },
    { label: 'Giao dịch đủ 100%', value: String(payments.length), icon: ShieldCheck, tone: 'text-emerald-700 bg-[#e9f5ef]' },
  ];

  return <div className="space-y-5">
    <PageHeader compact eyebrow="THANH TOÁN" title="Lịch sử thu tiền gói tập" />
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, icon: Icon, tone }) => <Surface className="p-5" key={label}><span className={`grid size-10 place-items-center rounded-xl ${tone}`}><Icon size={18} /></span><small className="mt-4 block text-[#8a7d82]">{label}</small><strong className="mt-1 block text-2xl">{value}</strong></Surface>)}</div>
    <div className="flex items-center gap-3 rounded-2xl border border-[#cfe5da] bg-[#edf7f2] px-4 py-3"><ShieldCheck className="shrink-0 text-emerald-700" size={18} /><strong className="text-sm text-emerald-900">Thu đủ một lần khi tạo tài khoản · không phát sinh công nợ</strong></div>
    <Surface className="overflow-hidden"><div className="flex flex-col gap-3 border-b p-5 sm:flex-row sm:items-center sm:justify-between"><div><h3 className="font-extrabold">Phiếu thu đã xác nhận</h3><p className="mt-1 text-[12px] text-[#897c81]">{targetPaymentId ? 'Phiếu được mở từ báo cáo đang được đưa lên đầu danh sách.' : 'Mã phiếu tăng theo thời điểm phát hành và không thay đổi khi sắp xếp danh sách.'}</p></div><label className="flex items-center gap-2 text-[11px] font-bold text-[#76696e]"><ArrowDownUp size={15} /><Select aria-label="Sắp xếp phiếu thu" className="!mt-0 min-w-[170px]" value={sortDirection} onChange={(event) => setSortDirection(event.target.value as 'DESC' | 'ASC')}><option value="DESC">Mới nhất trước</option><option value="ASC">Cũ nhất trước</option></Select></label></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-left text-[13px]"><thead className="bg-[#faf7f5] text-[9px] font-extrabold tracking-[.13em] text-[#8a7d82]"><tr>{['MÃ PHIẾU', 'KHÁCH HÀNG', 'GÓI', 'SỐ TIỀN', 'PHƯƠNG THỨC', 'NGÀY / NGƯỜI XÁC NHẬN'].map((x) => <th className="px-5 py-3" key={x}>{x}</th>)}</tr></thead><tbody>{sortedPayments.map((item) => { const customer = customers.find((entry) => entry.id === item.customerId); const pkg = packages.find((entry) => entry.id === item.packageId); return <tr className={`border-t transition hover:bg-brand-50/20 ${item.id === targetPaymentId ? 'bg-brand-50 ring-1 ring-inset ring-brand-200' : ''}`} key={item.id}><td className="px-5 py-4 text-[11px] font-extrabold tracking-[.03em] text-brand-500">{item.id.toUpperCase()}</td><td className="px-5 py-4"><strong>{customer?.name}</strong><small className="block text-[#91858a]">{customer?.code}</small></td><td className="px-5 py-4 font-semibold">{pkg ? packageMeta[pkg.type].shortName : '—'}</td><td className="px-5 py-4 font-extrabold">{money(item.amount)}</td><td className="px-5 py-4"><StatusBadge tone={item.method === 'TRANSFER' ? 'berry' : 'success'}>{item.method === 'TRANSFER' ? 'Chuyển khoản' : 'Tiền mặt'}</StatusBadge></td><td className="px-5 py-4"><strong>{formatPaymentDate(item.createdAt)}</strong><small className="block text-[#91858a]">{item.confirmedBy}</small></td></tr> })}</tbody></table></div></Surface>
  </div>;
}
