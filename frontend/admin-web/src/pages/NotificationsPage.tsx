import { BellRing, CalendarClock, CheckCheck, ClipboardCheck, PauseCircle, UserCog } from 'lucide-react';
import { Link } from 'react-router-dom';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';

type OperationalAlert = {
  id: string;
  title: string;
  detail: string;
  count: number;
  to: string;
  label: string;
  icon: typeof BellRing;
  tone: 'warning' | 'berry' | 'neutral';
};

export function NotificationsPage() {
  const { coachChangeRequests, bookings, packages, assessments, scheduleStatus } = useAdminStore();
  const candidates: OperationalAlert[] = [
    {
      id: 'coach-change',
      title: 'Yêu cầu PT chờ duyệt',
      detail: 'Đổi loại PT hoặc xin nghỉ cần Admin xử lý.',
      count: coachChangeRequests.filter((item) => item.status === 'PENDING').length,
      to: '/pt-schedules',
      label: 'Xem yêu cầu',
      icon: UserCog,
      tone: 'warning',
    },
    {
      id: 'unassigned',
      title: 'Booking chưa được phân PT',
      detail: 'Các booking này đang chặn việc công bố lịch tuần.',
      count: bookings.filter((item) => item.status === 'REGISTERED').length,
      to: '/assignments',
      label: 'Xếp lịch PT',
      icon: CalendarClock,
      tone: 'berry',
    },
    {
      id: 'assessment-review',
      title: 'Phiếu cuối gói chờ duyệt',
      detail: 'PT đã nộp số đo cuối chu kỳ và đang chờ Admin duyệt.',
      count: assessments.filter((item) => item.status === 'SUBMITTED').length,
      to: '/assessments',
      label: 'Duyệt kết quả',
      icon: ClipboardCheck,
      tone: 'berry',
    },
    {
      id: 'assessment-pending',
      title: 'Khách đủ buổi chưa được đo',
      detail: 'Gói đã đủ số buổi nhưng chưa có phiếu kết quả từ PT.',
      count: packages.filter((item) => item.status === 'AWAITING_ASSESSMENT').length,
      to: '/assessments',
      label: 'Xem danh sách',
      icon: CheckCheck,
      tone: 'warning',
    },
    {
      id: 'paused-package',
      title: 'Gói đang bảo lưu',
      detail: 'Theo dõi và kích hoạt lại khi khách sẵn sàng tập.',
      count: packages.filter((item) => item.status === 'PAUSED').length,
      to: '/packages',
      label: 'Quản lý gói',
      icon: PauseCircle,
      tone: 'neutral',
    },
    ...(scheduleStatus === 'DRAFT' ? [{
      id: 'schedule-draft',
      title: 'Lịch tuần chưa công bố',
      detail: 'Kiểm tra toàn bộ booking và PT trước khi gửi lịch đến khách.',
      count: 1,
      to: '/assignments',
      label: 'Kiểm tra lịch',
      icon: BellRing,
      tone: 'warning' as const,
    }] : []),
  ];
  const alerts = candidates.filter((item) => item.count > 0);

  const total = alerts.reduce((sum, item) => sum + item.count, 0);

  return <div className="space-y-5">
    <PageHeader
      eyebrow="VẬN HÀNH CẦN XỬ LÝ"
      title="Trung tâm thông báo"
      description="Tổng hợp tự động từ dữ liệu Backend, không dùng thông báo mẫu."
      actions={<StatusBadge tone={total ? 'berry' : 'neutral'}>{total} việc cần xử lý</StatusBadge>}
    />
    <Surface className="overflow-hidden">
      <div className="flex items-center justify-between border-b px-5 py-4">
        <div>
          <h3 className="font-extrabold">Ưu tiên hôm nay</h3>
          <p className="mt-1 text-[11px] text-[#8b7e83]">Bấm từng mục để đi thẳng đến màn xử lý.</p>
        </div>
      </div>
      {alerts.length ? <div className="divide-y">
        {alerts.map(({ icon: Icon, ...item }) => <Link className="group grid gap-3 px-5 py-4 transition hover:bg-brand-50/30 sm:grid-cols-[44px_1fr_auto] sm:items-center" key={item.id} to={item.to}>
          <span className="grid size-11 place-items-center rounded-2xl bg-[#f7efec] text-brand-500 transition group-hover:bg-white group-hover:shadow-sm"><Icon size={18} /></span>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <strong className="text-[13px]">{item.title}</strong>
              <StatusBadge tone={item.tone}>{item.count}</StatusBadge>
            </div>
            <p className="mt-1 text-[11px] text-[#817479]">{item.detail}</p>
          </div>
          <span className="text-[11px] font-extrabold text-brand-500">{item.label} →</span>
        </Link>)}
      </div> : <EmptyState title="Không có việc tồn đọng" description="Các luồng vận hành hiện đã được xử lý đầy đủ." />}
    </Surface>
  </div>;
}
