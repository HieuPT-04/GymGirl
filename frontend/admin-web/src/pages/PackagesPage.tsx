import { CalendarClock, PauseCircle, PlayCircle, ShieldCheck } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useSearchParams } from 'react-router-dom';
import { PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';
import { packageMeta } from '../types/admin';
import { canUsePackage } from '../utils/payments';

const packageStatusLabel = {
  ACTIVE: 'Đang tập',
  PAUSED: 'Bảo lưu',
  AWAITING_ASSESSMENT: 'Chờ đánh giá',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
} as const;

export function PackagesPage() {
  const { packages, customers, setPackageStatus } = useAdminStore();
  const [searchParams] = useSearchParams();
  const targetPackageId = searchParams.get('package');
  const orderedPackages = [...packages].sort((left, right) => left.id === targetPackageId ? -1 : right.id === targetPackageId ? 1 : 0);
  return <div className="space-y-5">
    <PageHeader compact eyebrow="GÓI KHÁCH HÀNG" title="Quản lý gói và quyền tập" />
    <div className="flex items-center gap-3 rounded-2xl border border-[#cfe5da] bg-[#edf7f2] p-4"><span className="grid size-9 shrink-0 place-items-center rounded-xl bg-white text-emerald-700 shadow-sm"><ShieldCheck size={17} /></span><strong className="text-[12px] text-emerald-900">Giá cố định · thu đủ một lần · kích hoạt ngay</strong></div>
    <div className="grid gap-4 md:grid-cols-3">{Object.entries(packageMeta).map(([key, meta]) => <Surface className="group p-5 transition hover:-translate-y-0.5" key={key}><StatusBadge tone="berry">12 BUỔI</StatusBadge><h3 className="mt-4 text-lg font-extrabold">{meta.name}</h3><p className="mt-2 text-2xl font-extrabold text-brand-500">{meta.listPrice.toLocaleString('vi-VN')}đ</p><p className="mt-2 text-[11px] text-[#877a80]">Tối đa {meta.capacity} khách/PT/ca · thanh toán đủ khi đăng ký</p></Surface>)}</div>
    <Surface className="overflow-hidden"><div className="border-b p-5"><h3 className="font-extrabold">Danh sách gói</h3>{targetPackageId ? <p className="mt-1 text-xs text-brand-600">Gói được mở từ báo cáo đang ở đầu danh sách.</p> : null}</div><div className="overflow-x-auto"><table className="w-full min-w-[900px] text-left text-[13px]"><thead className="bg-[#faf7f5] text-[9px] font-extrabold tracking-[.13em] text-[#8d8185]"><tr>{['KHÁCH', 'LOẠI GÓI', 'TIẾN ĐỘ', 'GIÁ ĐÃ THU', 'QUYỀN TẬP', 'TRẠNG THÁI', 'THAO TÁC'].map((x) => <th className="px-5 py-3" key={x}>{x}</th>)}</tr></thead><tbody>{orderedPackages.map((item) => { const customer = customers.find((entry) => entry.id === item.customerId); const canTrain = canUsePackage(item) && customer?.status === 'ACTIVE'; const progress = Math.min(100, item.completedSessions / item.totalSessions * 100); return <tr className={`border-t transition hover:bg-brand-50/20 ${item.id === targetPackageId ? 'bg-brand-50 ring-1 ring-inset ring-brand-200' : ''}`} key={item.id}><td className="px-5 py-4 font-bold">{customer?.name}<small className="mt-0.5 block font-normal text-[#91858a]">{customer?.code}</small></td><td className="px-5 py-4 font-semibold">{packageMeta[item.type].shortName}</td><td className="px-5 py-4"><div className="min-w-[150px]"><div className="flex items-center justify-between gap-3"><strong>{item.completedSessions}/{item.totalSessions} buổi</strong>{item.reservedSessions > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-1 text-[10px] font-bold text-brand-500" title="Số buổi đã đặt nhưng chưa hoàn thành"><CalendarClock size={12} /> {item.reservedSessions} lịch sắp tới</span>}</div><div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#eee5e2]"><span className="block h-full rounded-full bg-gradient-to-r from-brand-500 to-[#dc4775]" style={{ width: `${progress}%` }} /></div></div></td><td className="px-5 py-4"><strong>{item.salePrice.toLocaleString('vi-VN')}đ</strong></td><td className="px-5 py-4">{canTrain ? <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-700"><ShieldCheck size={15} /> Được tập</span> : <span className="text-[11px] font-semibold text-[#82757a]">Tạm dừng</span>}</td><td className="px-5 py-4"><StatusBadge tone={item.status === 'ACTIVE' ? 'success' : item.status === 'AWAITING_ASSESSMENT' ? 'berry' : 'neutral'}>{packageStatusLabel[item.status]}</StatusBadge></td><td className="px-5 py-4">{item.status === 'ACTIVE' && <Button variant="secondary" onClick={() => setPackageStatus(item.id, 'PAUSED')}><PauseCircle size={15} /> Bảo lưu</Button>}{item.status === 'PAUSED' && <Button onClick={() => setPackageStatus(item.id, 'ACTIVE')}><PlayCircle size={15} /> Kích hoạt</Button>}</td></tr> })}</tbody></table></div></Surface>
  </div>;
}
