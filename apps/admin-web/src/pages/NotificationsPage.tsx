import { AlertTriangle, BellRing, CalendarClock, CheckCheck, ClipboardCheck, PauseCircle, UserCog } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { SearchInput, Select } from '../components/ui/FormField';
import { EmptyState, PageHeader, Surface } from '../components/ui/PageHeader';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAdminStore } from '../store/AdminStore';

const PAGE_SIZE = 6;
const OPS_SEEN_COUNTS_KEY = 'women-gym-admin-notification-ops-seen-counts';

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

function relativeTime(value: string) {
  const diffMs = Date.now() - new Date(value).getTime();
  const minutes = Math.max(0, Math.round(diffMs / 60_000));
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.round(hours / 24);
  return `${days} ngày trước`;
}

function statusFromBody(body: string) {
  const match = body.match(/•\s*(\d{3})/);
  return match ? Number(match[1]) : null;
}

function paginate<T>(items: T[], page: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const start = (safePage - 1) * PAGE_SIZE;
  return {
    items: items.slice(start, start + PAGE_SIZE),
    page: safePage,
    totalPages,
  };
}

function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return <div className="flex items-center justify-between border-t px-5 py-3">
    <span className="text-[11px] font-semibold text-[#8b7e83]">Trang {page}/{totalPages}</span>
    <div className="flex gap-2">
      <button className="rounded-xl border border-[#e1d7d2] px-3 py-2 text-[11px] font-bold disabled:opacity-45" disabled={page <= 1} onClick={() => onPageChange(page - 1)} type="button">Trước</button>
      <button className="rounded-xl border border-[#e1d7d2] px-3 py-2 text-[11px] font-bold disabled:opacity-45" disabled={page >= totalPages} onClick={() => onPageChange(page + 1)} type="button">Sau</button>
    </div>
  </div>;
}

export function NotificationsPage() {
  const navigate = useNavigate();
  const { coachChangeRequests, bookings, packages, assessments, scheduleStatus, notifications, unreadNotificationCount, markNotificationRead } = useAdminStore();
  const [activeTab, setActiveTab] = useState<'ops' | 'system'>('ops');
  const [opsSearch, setOpsSearch] = useState('');
  const [systemSearch, setSystemSearch] = useState('');
  const [systemReadFilter, setSystemReadFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');
  const [opsPage, setOpsPage] = useState(1);
  const [systemPage, setSystemPage] = useState(1);
  const [seenOpsCounts, setSeenOpsCounts] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(OPS_SEEN_COUNTS_KEY) ?? '{}') as Record<string, number>;
    } catch {
      return {};
    }
  });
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
  const errorNotifications = notifications.filter((item) => {
    const status = statusFromBody(item.body);
    return item.type === 'ERROR_LOG_CREATED' && item.targetType === 'ERROR_LOG' && item.targetId && status !== null && status >= 500;
  });
  const opsKeyword = opsSearch.trim().toLocaleLowerCase('vi');
  const systemKeyword = systemSearch.trim().toLocaleLowerCase('vi');
  const visibleAlerts = useMemo(() => alerts.filter((item) =>
    !opsKeyword || `${item.title} ${item.detail} ${item.label}`.toLocaleLowerCase('vi').includes(opsKeyword)
  ), [alerts, opsKeyword]);
  const visibleErrorNotifications = useMemo(() => errorNotifications.filter((item) => {
    const matchesSearch = !systemKeyword || `${item.title} ${item.body}`.toLocaleLowerCase('vi').includes(systemKeyword);
    const matchesRead =
      systemReadFilter === 'ALL' ||
      (systemReadFilter === 'UNREAD' && !item.readAt) ||
      (systemReadFilter === 'READ' && Boolean(item.readAt));
    return matchesSearch && matchesRead;
  }), [errorNotifications, systemKeyword, systemReadFilter]);
  const pagedAlerts = paginate(visibleAlerts, opsPage);
  const pagedErrorNotifications = paginate(visibleErrorNotifications, systemPage);
  const unseenOpsCount = alerts.reduce((sum, item) => sum + Math.max(0, item.count - (seenOpsCounts[item.id] ?? 0)), 0);
  const unreadSystemCount = errorNotifications.filter((item) => !item.readAt).length;
  const opsSnapshot = alerts.map((item) => `${item.id}:${item.count}`).join('|');

  useEffect(() => {
    setOpsPage(1);
  }, [opsSearch]);

  useEffect(() => {
    setSystemPage(1);
  }, [systemSearch, systemReadFilter]);

  useEffect(() => {
    if (activeTab !== 'ops' || !alerts.length) return;
    setSeenOpsCounts((current) => {
      let changed = false;
      const next = { ...current };
      alerts.forEach((item) => {
        if ((next[item.id] ?? 0) < item.count) {
          next[item.id] = item.count;
          changed = true;
        }
      });
      if (!changed) return current;
      window.localStorage.setItem(OPS_SEEN_COUNTS_KEY, JSON.stringify(next));
      return next;
    });
  }, [activeTab, opsSnapshot]);

  const openErrorLog = async (notificationId: string, errorLogId: string) => {
    try {
      await markNotificationRead(notificationId);
    } catch (error) {
      toast.error('Không thể đánh dấu thông báo đã đọc.');
    }
    navigate(`/error-logs?errorId=${encodeURIComponent(errorLogId)}`);
  };

  return <div className="space-y-5">
    <PageHeader
      eyebrow="VẬN HÀNH CẦN XỬ LÝ"
      title="Trung tâm thông báo"
      description="Tổng hợp tự động từ dữ liệu Backend, không dùng thông báo mẫu."
      actions={<StatusBadge tone={unreadNotificationCount ? 'berry' : 'neutral'}>{unreadNotificationCount} thông báo chưa đọc</StatusBadge>}
    />
    <Surface className="overflow-hidden p-2">
      <div className="grid grid-cols-2 gap-2">
        <button className={`rounded-2xl px-4 py-3 text-left transition ${activeTab === 'ops' ? 'bg-brand-500 text-white shadow-[0_10px_24px_rgba(183,31,85,.16)]' : 'bg-[#faf7f5] text-[#6f6267] hover:bg-brand-50/50'}`} onClick={() => setActiveTab('ops')} type="button">
          <span className="block text-[10px] font-black uppercase tracking-[.12em] opacity-70">Vận hành</span>
          <strong className="mt-1 block text-sm">Ưu tiên hôm nay</strong>
          <small className="mt-1 block text-[10px] opacity-70">{unseenOpsCount} chưa xem</small>
        </button>
        <button className={`rounded-2xl px-4 py-3 text-left transition ${activeTab === 'system' ? 'bg-brand-500 text-white shadow-[0_10px_24px_rgba(183,31,85,.16)]' : 'bg-[#faf7f5] text-[#6f6267] hover:bg-brand-50/50'}`} onClick={() => setActiveTab('system')} type="button">
          <span className="block text-[10px] font-black uppercase tracking-[.12em] opacity-70">Hệ thống</span>
          <strong className="mt-1 block text-sm">Log hệ thống</strong>
          <small className="mt-1 block text-[10px] opacity-70">{unreadSystemCount} chưa đọc</small>
        </button>
      </div>
    </Surface>
    {activeTab === 'ops' ? <Surface className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h3 className="font-extrabold">Ưu tiên hôm nay</h3>
          <p className="mt-1 text-[11px] text-[#8b7e83]">Bấm từng mục để đi thẳng đến màn xử lý.</p>
        </div>
        <SearchInput className="lg:w-80" value={opsSearch} onChange={(event) => setOpsSearch(event.target.value)} onClear={() => setOpsSearch('')} placeholder="Tìm theo tên mục, mô tả..." />
      </div>
      {visibleAlerts.length ? <div className="divide-y">
        {pagedAlerts.items.map(({ icon: Icon, ...item }) => {
          const unseen = Math.max(0, item.count - (seenOpsCounts[item.id] ?? 0));
          return <Link className="group grid gap-3 px-5 py-4 transition hover:bg-brand-50/30 sm:grid-cols-[44px_1fr_auto] sm:items-center" key={item.id} to={item.to}>
            <span className="grid size-11 place-items-center rounded-2xl bg-[#f7efec] text-brand-500 transition group-hover:bg-white group-hover:shadow-sm"><Icon size={18} /></span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <strong className="text-[13px]">{item.title}</strong>
                {unseen ? <StatusBadge tone={item.tone}>{unseen}</StatusBadge> : null}
              </div>
              <p className="mt-1 text-[11px] text-[#817479]">{item.detail}</p>
            </div>
            <span className="text-[11px] font-extrabold text-brand-500">{item.label} →</span>
          </Link>;
        })}
      </div> : <EmptyState title="Không có việc tồn đọng" description="Các luồng vận hành hiện đã được xử lý đầy đủ." />}
      <Pagination page={pagedAlerts.page} totalPages={pagedAlerts.totalPages} onPageChange={setOpsPage} />
    </Surface> : <Surface className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b px-5 py-4 xl:flex-row xl:items-center xl:justify-between">
        <div>
          <h3 className="font-extrabold">Log hệ thống</h3>
          <p className="mt-1 text-[11px] text-[#8b7e83]">Chỉ hiển thị thông báo lỗi server 5xx. Lỗi 4xx xem ở Nhật ký lỗi.</p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <SearchInput className="sm:w-80" value={systemSearch} onChange={(event) => setSystemSearch(event.target.value)} onClear={() => setSystemSearch('')} placeholder="Tìm exception, endpoint..." />
          <Select className="!mt-0 sm:w-40" value={systemReadFilter} onChange={(event) => setSystemReadFilter(event.target.value as typeof systemReadFilter)}>
            <option value="ALL">Tất cả</option>
            <option value="UNREAD">Chưa đọc</option>
            <option value="READ">Đã đọc</option>
          </Select>
        </div>
      </div>
      {visibleErrorNotifications.length ? <div className="divide-y">
        {pagedErrorNotifications.items.map((item) => {
          const unread = !item.readAt;
          const status = statusFromBody(item.body);
          const critical = status !== null && status >= 500;
          return <button
            className={`group grid w-full gap-3 px-5 py-4 text-left transition hover:bg-brand-50/30 sm:grid-cols-[44px_1fr_auto] sm:items-center ${unread ? 'bg-[#fff8f9]' : ''}`}
            key={item.id}
            onClick={() => void openErrorLog(item.id, item.targetId!)}
            type="button"
          >
            <span className={`grid size-11 place-items-center rounded-2xl transition group-hover:bg-white group-hover:shadow-sm ${critical ? 'bg-[#fff0ed] text-[#b13e33]' : 'bg-[#fff7e8] text-[#9a5a12]'}`}><AlertTriangle size={18} /></span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <strong className={`text-[13px] ${unread ? 'text-[#2d2025]' : 'text-[#62565b]'}`}>{item.title}</strong>
                <StatusBadge tone={critical ? 'berry' : 'warning'}>{status ?? 1}</StatusBadge>
                {unread ? <span className="size-2 rounded-full bg-brand-500" /> : null}
              </div>
              <p className={`mt-1 truncate text-[11px] ${unread ? 'font-bold text-[#51454a]' : 'text-[#817479]'}`}>{item.body}</p>
              <p className="mt-1 text-[10px] font-semibold text-[#9a8d92]">{relativeTime(item.createdAt)}</p>
            </div>
            <span className="text-[11px] font-extrabold text-brand-500">Xem chi tiết →</span>
          </button>;
        })}
      </div> : <EmptyState title="Không có lỗi hệ thống" description="Chưa ghi nhận ErrorLog nào cần Admin xem xét." />}
      <Pagination page={pagedErrorNotifications.page} totalPages={pagedErrorNotifications.totalPages} onPageChange={setSystemPage} />
    </Surface>}
  </div>;
}
