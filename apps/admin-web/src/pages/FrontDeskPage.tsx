import { ArrowRight, CalendarCheck2, ClipboardList, MessageCircle, Plus, UserRoundCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Surface } from '../components/ui/PageHeader';
import { useAdminStore } from '../store/AdminStore';
import { bookingsForDate } from '../utils/scheduleViews';
import { currentBusinessDate } from '../utils/week';

export function FrontDeskPage() {
  const { customers, bookings, coaches, coachChangeRequests, scheduleRequests, scheduleWeekViews, unreadNotificationCount } = useAdminStore();
  const todayBookings = bookingsForDate(scheduleWeekViews, currentBusinessDate());
  const pendingRequests = coachChangeRequests.filter((item) => item.status === 'PENDING').length;
  const pendingPtSlots = scheduleRequests.filter((item) => item.status === 'PENDING').length;
  const checkedInToday = todayBookings.filter((item) => ['CHECKED_IN', 'COMPLETED'].includes(item.status)).length;
  const stats = [
    { label: 'Khách đang hoạt động', value: customers.filter((item) => item.status === 'ACTIVE').length, note: 'Tra cứu hồ sơ và tạo tài khoản khách', icon: Users },
    { label: 'Booking hôm nay', value: todayBookings.length, note: `${checkedInToday} khách đã có mặt`, icon: CalendarCheck2 },
    { label: 'PT đang hoạt động', value: coaches.filter((item) => item.status === 'ACTIVE').length, note: `${pendingPtSlots} ca PT chờ kiểm tra`, icon: UserRoundCheck },
    { label: 'Yêu cầu cần xử lý', value: pendingRequests, note: 'Đổi loại PT hoặc xin nghỉ ca', icon: ClipboardList },
  ];
  const tasks = [
    { to: '/customers', title: 'Quản lý khách hàng', note: 'Tạo tài khoản khách, xem gói hiện tại và quyền đặt lịch', icon: Plus },
    { to: '/schedule', title: 'Lịch tập và booking', note: 'Xem lớp trong tuần, danh sách khách và trạng thái điểm danh', icon: CalendarCheck2 },
    { to: '/pt-schedules', title: 'Lịch PT đăng ký', note: 'Theo dõi khung giờ PT gửi lên để hỗ trợ điều phối', icon: UserRoundCheck },
    { to: '/orders', title: 'Yêu cầu PT / xin nghỉ', note: `${pendingRequests} yêu cầu đang chờ xử lý`, icon: ClipboardList },
    { to: '/chat', title: 'Chat hỗ trợ', note: 'Trả lời khách và PT từ quầy', icon: MessageCircle },
  ];

  return <div className="space-y-5">
    <section className="rounded-[26px] border border-[#eadfda] bg-white p-6 shadow-[0_18px_46px_rgba(52,34,40,.055)] md:p-7">
      <p className="text-[10px] font-extrabold tracking-[.18em] text-brand-500">QUẦY LỄ TÂN</p>
      <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-3xl font-extrabold tracking-[-.04em]">Vận hành trong ngày</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-[#7d7075]">Màn này chỉ giữ các việc lễ tân cần làm: khách hàng, lịch tập, PT đăng ký, yêu cầu đổi/xin nghỉ và chat hỗ trợ. Không hiển thị doanh thu hoặc báo cáo quản trị.</p>
        </div>
        <Link to="/customers"><Button><Plus size={16} /> Tạo khách hàng</Button></Link>
      </div>
    </section>

    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{stats.map(({ label, value, note, icon: Icon }) => <Surface className="p-5" key={label}>
      <span className="grid size-10 place-items-center rounded-xl border border-brand-100 bg-brand-50 text-brand-500"><Icon size={18} /></span>
      <strong className="mt-5 block text-3xl font-extrabold">{value}</strong>
      <p className="mt-1 text-[13px] font-bold">{label}</p>
      <small className="mt-2 block text-[11px] text-[#8a7d82]">{note}</small>
    </Surface>)}</section>

    <Surface className="overflow-hidden">
      <div className="border-b px-5 py-4">
        <h3 className="font-extrabold">Lối tắt nghiệp vụ</h3>
        <p className="mt-1 text-xs text-[#897c81]">Các màn dùng hằng ngày tại quầy.</p>
      </div>
      <div className="grid gap-3 p-5 lg:grid-cols-2">{tasks.map(({ to, title, note, icon: Icon }) => <Link className="flex min-h-[92px] items-center gap-4 rounded-2xl border border-[#eadfda] bg-white p-4 transition hover:border-brand-200 hover:bg-brand-50/45" to={to} key={to}>
        <span className="grid size-11 place-items-center rounded-xl bg-brand-50 text-brand-500"><Icon size={18} /></span>
        <span className="min-w-0 flex-1"><strong className="block text-sm">{title}</strong><small className="mt-1 block text-[11px] leading-5 text-[#887b80]">{note}</small></span>
        <ArrowRight size={17} className="text-[#a99da1]" />
      </Link>)}</div>
    </Surface>

    {unreadNotificationCount > 0 ? <Surface className="flex flex-col gap-3 border-brand-100 bg-brand-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
      <div><strong className="text-sm">Có {unreadNotificationCount} thông báo mới</strong><p className="mt-1 text-xs text-[#897c81]">Kiểm tra những việc cần quầy hỗ trợ trong ngày.</p></div>
      <Link to="/notifications"><Button variant="secondary">Xem thông báo</Button></Link>
    </Surface> : null}
  </div>;
}
