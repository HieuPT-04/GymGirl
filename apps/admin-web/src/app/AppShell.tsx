import { motion } from 'motion/react';
import { AlertTriangle, ArrowLeft, ArrowRightLeft, BarChart3, Bell, CalendarCheck2, CalendarRange, ClipboardCheck, ClipboardList, CreditCard, FileClock, HeartHandshake, LayoutDashboard, LogOut, Menu, MessageCircle, Package, Settings, Sparkles, Users, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { SearchInput } from '../components/ui/FormField';
import { backend } from '../services/api';
import { createAdminInboxRealtimeClient } from '../services/chatRealtime';
import { useAdminStore } from '../store/AdminStore';
import type { PackageType } from '../types/admin';
import { getRequiredCoachCount } from '../utils/scheduling';
import { uniqueScheduleBookings } from '../utils/scheduleViews';
import { currentBusinessDate } from '../utils/week';

const ADMIN_CHAT_UNREAD_EVENT = 'women-gym-admin-chat-unread-count';
const SIDEBAR_SEEN_COUNTS_KEY = 'women-gym-admin-sidebar-seen-counts';
const PERSISTENT_BADGE_ROUTES = new Set(['/assignments']);

const groups = [
  { label: 'TỔNG QUAN', items: [{ to: '/dashboard', label: 'Tổng quan', icon: LayoutDashboard }] },
  { label: 'KHÁCH & GÓI', items: [{ to: '/customers', label: 'Khách hàng & PT', icon: Users }, { to: '/packages', label: 'Gói tập', icon: Package }, { to: '/package-transfers', label: 'Pass gói', icon: ArrowRightLeft }, { to: '/payments', label: 'Thanh toán', icon: CreditCard }, { to: '/assessments', label: 'Đánh giá cuối gói', icon: ClipboardCheck }] },
  { label: 'LỊCH & ĐIỀU PHỐI', items: [{ to: '/pt-schedules', label: 'Lịch PT đăng ký', icon: CalendarCheck2 }, { to: '/orders', label: 'Quản lý đơn', icon: ClipboardList }, { to: '/assignments', label: 'Xếp lịch PT', icon: Sparkles }, { to: '/schedule', label: 'Lịch và booking', icon: CalendarRange }] },
  { label: 'CRM', items: [{ to: '/crm/retention', label: 'Giữ chân khách hàng', icon: HeartHandshake }] },
  { label: 'VẬN HÀNH', items: [{ to: '/reports', label: 'Báo cáo', icon: BarChart3 }, { to: '/notifications', label: 'Thông báo', icon: Bell }, { to: '/chat', label: 'Chat', icon: MessageCircle }, { to: '/settings', label: 'Cấu hình', icon: Settings }, { to: '/audit', label: 'Nhật ký hệ thống', icon: FileClock }, { to: '/error-logs', label: 'Nhật ký lỗi', icon: AlertTriangle }] },
];

const receptionistGroups = [
  { label: 'TỔNG QUAN', items: [{ to: '/front-desk', label: 'Quầy lễ tân', icon: LayoutDashboard }] },
  { label: 'KHÁCH & LỊCH', items: [{ to: '/customers', label: 'Khách hàng & PT', icon: Users }, { to: '/pt-schedules', label: 'Lịch PT đăng ký', icon: CalendarCheck2 }, { to: '/orders', label: 'Quản lý đơn', icon: ClipboardList }, { to: '/schedule', label: 'Lịch và booking', icon: CalendarRange }] },
  { label: 'HỖ TRỢ', items: [{ to: '/notifications', label: 'Thông báo', icon: Bell }, { to: '/chat', label: 'Chat', icon: MessageCircle }] },
];

const titles: Record<string, string> = {
  '/front-desk': 'Quầy lễ tân', '/dashboard': 'Tổng quan vận hành', '/customers': 'Khách hàng & PT', '/packages': 'Quản lý gói tập', '/package-transfers': 'Pass gói', '/payments': 'Thanh toán', '/assessments': 'Đánh giá cuối gói', '/pt-schedules': 'Lịch PT đăng ký', '/orders': 'Quản lý đơn', '/demand': 'Nhu cầu tuần sau', '/assignments': 'Xếp lịch PT', '/schedule': 'Lịch và booking', '/coaches': 'Khách hàng & PT', '/crm/retention': 'CRM · Giữ chân khách hàng', '/reports': 'Báo cáo vận hành', '/notifications': 'Trung tâm thông báo', '/chat': 'Chat hỗ trợ', '/settings': 'Cấu hình hệ thống', '/audit': 'Nhật ký hệ thống', '/error-logs': 'Nhật ký lỗi hệ thống',
};

function SidebarContent({ close, onLogout, chatUnreadCount, roles }: { close: () => void; onLogout: () => Promise<void>; chatUnreadCount: number; roles: string[] }) {
  const { scheduleRequests, coachChangeRequests, bookings, assignments, assessments, unreadNotificationCount, operationWeek } = useAdminStore();
  const location = useLocation();
  const isReceptionistOnly = roles.includes('RECEPTIONIST') && !roles.includes('ADMIN');
  const visibleGroups = isReceptionistOnly ? receptionistGroups : groups;
  const [seenCounts, setSeenCounts] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(window.localStorage.getItem(SIDEBAR_SEEN_COUNTS_KEY) ?? '{}') as Record<string, number>;
    } catch {
      return {};
    }
  });
  const demandKeys = [...new Set(bookings.filter((item) => item.status !== 'CANCELLED').map((item) => `${item.date}|${item.startTime}|${item.packageType}`))];
  const missingCoaches = demandKeys.reduce((sum, key) => { const [date, startTime, type] = key.split('|') as [string, string, PackageType]; const demand = bookings.filter((item) => item.date === date && item.startTime === startTime && item.packageType === type && item.status !== 'CANCELLED').length; const required = getRequiredCoachCount(demand, type); const assigned = assignments.filter((item) => item.date === date && item.startTime === startTime && item.packageType === type).length; return sum + Math.max(0, required - assigned); }, 0);
  const assignmentPendingCount = useMemo(() => {
    const weekDates = new Set(operationWeek.map((item) => item.date));
    const groups = new Map<string, { demand: number; capacity: number }>();
    bookings.filter((item) => item.status === 'REGISTERED' && weekDates.has(item.date)).forEach((booking) => {
      const key = `${booking.date}|${booking.startTime}|${booking.packageType}`;
      const current = groups.get(key) ?? { demand: 0, capacity: 0 };
      current.demand += 1;
      groups.set(key, current);
    });
    assignments.forEach((assignment) => {
      const key = `${assignment.date}|${assignment.startTime}|${assignment.packageType}`;
      const current = groups.get(key);
      if (current) current.capacity += assignment.capacity;
    });
    return [...groups.values()].reduce((total, group) => total + Math.max(0, group.demand - group.capacity), 0);
  }, [bookings, assignments, operationWeek]);
  const rawCounts = useMemo<Record<string, number>>(() => ({ '/assessments': assessments.filter((item) => item.status !== 'APPROVED').length, '/pt-schedules': scheduleRequests.filter((item) => item.status === 'PENDING').length, '/orders': coachChangeRequests.filter((item) => item.status === 'PENDING').length, '/demand': missingCoaches, '/assignments': assignmentPendingCount, '/notifications': unreadNotificationCount, '/chat': chatUnreadCount }), [assessments, scheduleRequests, coachChangeRequests, missingCoaches, assignmentPendingCount, unreadNotificationCount, chatUnreadCount]);
  const counts = useMemo<Record<string, number>>(() => Object.fromEntries(Object.entries(rawCounts).map(([path, count]) => [path, PERSISTENT_BADGE_ROUTES.has(path) ? count : Math.max(0, count - (seenCounts[path] ?? 0))])), [rawCounts, seenCounts]);

  useEffect(() => {
    const currentCount = rawCounts[location.pathname];
    if (!currentCount) return;
    setSeenCounts((current) => {
      if ((current[location.pathname] ?? 0) >= currentCount) return current;
      const next = { ...current, [location.pathname]: currentCount };
      window.localStorage.setItem(SIDEBAR_SEEN_COUNTS_KEY, JSON.stringify(next));
      return next;
    });
  }, [location.pathname, rawCounts]);
  return <>
    <div className="flex items-center gap-3 px-2">
      <span className="grid size-11 place-items-center rounded-2xl border border-white/10 bg-gradient-to-br from-[#df3f73] to-[#9f1948] text-lg font-extrabold shadow-[0_12px_30px_rgba(189,36,88,.34)] ring-4 ring-white/[.035]">W</span>
      <div><strong className="block text-[13px] font-extrabold tracking-[.17em]">HP FITNESS</strong><small className="text-[9px] font-semibold tracking-[.08em] text-white/38">{isReceptionistOnly ? 'FRONT DESK' : 'ADMIN OPERATION'}</small></div>
      <button className="ml-auto rounded-lg p-1 text-white/60 lg:hidden" onClick={close}><X size={18} /></button>
    </div>
    <div className="mt-8 flex-1 overflow-y-auto pr-1 [scrollbar-width:none]">
      {visibleGroups.map((group) => <div className="mb-6" key={group.label}>
        <p className="mb-2 px-3 text-[8px] font-extrabold tracking-[.2em] text-white/28">{group.label}</p>
        <nav className="grid gap-1">{group.items.map(({ to, label, icon: Icon }) => { const count = counts[to] ?? 0; return <NavLink key={to} to={to} onClick={close} className={({ isActive }) => `group flex min-h-11 items-center gap-2.5 rounded-[13px] px-2.5 text-[12px] font-semibold transition duration-200 ${isActive ? 'bg-gradient-to-r from-white/13 to-white/7 text-white shadow-[inset_3px_0_#ef765f,0_8px_18px_rgba(0,0,0,.08)]' : 'text-white/52 hover:bg-white/[.055] hover:text-white'}`}><span className="grid size-7 place-items-center rounded-lg bg-white/[.035] transition group-hover:bg-white/[.07]"><Icon size={15} strokeWidth={1.9} /></span><span className="flex-1">{label}</span>{count ? <span className="grid min-w-5 place-items-center rounded-lg bg-gradient-to-b from-[#fb8a73] to-[#ef765f] px-1.5 py-1 text-[9px] font-extrabold text-[#351d24] shadow-sm">{count}</span> : null}</NavLink> })}</nav>
      </div>)}
    </div>
    <div className="flex items-center gap-3 rounded-2xl border border-white/[.06] bg-white/[.035] px-3 py-3">
      <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-[#d62f68] to-[#9f1948] text-[10px] font-extrabold shadow-lg">NT</span>
      <span className="min-w-0 flex-1"><strong className="block truncate text-[12px] font-bold">Ngọc Trâm</strong><small className="text-[9px] text-white/42">{isReceptionistOnly ? 'Lễ tân' : 'Quản trị viên'}</small></span>
      <button aria-label="Đăng xuất" title="Đăng xuất" className="grid size-8 place-items-center rounded-lg text-white/45 transition hover:bg-white/[.08] hover:text-white" onClick={() => void onLogout()}><LogOut size={15} /></button>
    </div>
  </>;
}

export function AppShell({ onLogout, roles }: { onLogout: () => Promise<void>; roles: string[] }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const { bookings, customers, coaches, scheduleWeekViews, unreadNotificationCount } = useAdminStore();
  const searchableBookings = uniqueScheduleBookings(scheduleWeekViews);
  const searchText = globalSearch.trim().toLocaleLowerCase('vi');
  const searchResults = searchText ? [
    ...customers.filter((item) => `${item.name} ${item.phone} ${item.code}`.toLocaleLowerCase('vi').includes(searchText)).slice(0, 4).map((item) => ({ id: `customer-${item.id}`, title: item.name, detail: `${item.code} · ${item.phone}`, to: `/customers?q=${encodeURIComponent(item.name)}`, type: 'Khách hàng' })),
    ...coaches.filter((item) => `${item.name} ${item.phone} ${item.code}`.toLocaleLowerCase('vi').includes(searchText)).slice(0, 3).map((item) => ({ id: `coach-${item.id}`, title: `PT ${item.name}`, detail: `${item.code} · ${item.employment === 'FULL_TIME' ? 'Full-time' : 'Part-time'}`, to: `/customers?view=coaches&coach=${item.id}`, type: 'PT' })),
    ...searchableBookings.filter((item) => {
      const customer = customers.find((entry) => entry.id === item.customerId);
      return `${item.id} ${customer?.name ?? ''} ${item.date} ${item.startTime}`.toLocaleLowerCase('vi').includes(searchText);
    }).slice(0, 3).map((item) => {
      const customer = customers.find((entry) => entry.id === item.customerId);
      return { id: `booking-${item.id}`, title: customer?.name ?? item.id, detail: `${item.date} · ${item.startTime} · ${item.status}`, to: `/schedule?date=${item.date}${item.classSessionId ? `&session=${item.classSessionId}` : ''}&booking=${item.id}`, type: 'Booking' };
    }),
  ].slice(0, 8) : [];
  const isReceptionistOnly = roles.includes('RECEPTIONIST') && !roles.includes('ADMIN');
  const homePath = isReceptionistOnly ? '/front-desk' : '/dashboard';
  const goBack = () => {
    const historyIndex = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (historyIndex > 0) navigate(-1);
    else navigate(homePath);
  };
  const todayLabel = new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(`${currentBusinessDate()}T12:00:00+07:00`)).toLocaleUpperCase('vi');

  useEffect(() => {
    let disposed = false;
    let cleanupRealtime: (() => void) | null = null;

    const loadChatUnreadCount = async (userId: string) => {
      try {
        const rooms = await backend.rooms(userId);
        if (!disposed) {
          setChatUnreadCount(rooms.reduce((sum, room) => sum + (room.unreadCount ?? 0), 0));
        }
      } catch {
        if (!disposed) setChatUnreadCount(0);
      }
    };

    void backend.me().then((me) => {
      if (disposed) return;
      void loadChatUnreadCount(me.id);
      const realtime = createAdminInboxRealtimeClient(me.id, {
        onMessage: (event) => {
          if (event.type !== 'MESSAGE_CREATED') return;
          if (event.userId && event.userId !== me.id) {
            setChatUnreadCount((count) => count + 1);
          }
          void loadChatUnreadCount(me.id);
        },
      });
      realtime.connect();
      const intervalId = window.setInterval(() => void loadChatUnreadCount(me.id), 5000);
      const onUnreadChange = (event: Event) => {
        const count = (event as CustomEvent<number>).detail;
        if (typeof count === 'number') setChatUnreadCount(count);
      };
      window.addEventListener(ADMIN_CHAT_UNREAD_EVENT, onUnreadChange);
      cleanupRealtime = () => {
        realtime.disconnect();
        window.clearInterval(intervalId);
        window.removeEventListener(ADMIN_CHAT_UNREAD_EVENT, onUnreadChange);
      };
    }).catch(() => {
      if (!disposed) setChatUnreadCount(0);
    });

    return () => {
      disposed = true;
      cleanupRealtime?.();
    };
  }, []);

  return <div className="min-h-screen bg-[radial-gradient(circle_at_82%_5%,rgba(242,214,224,.35),transparent_26%),linear-gradient(180deg,#faf7f5_0%,#f6f1ee_100%)] lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
    {mobileOpen && <button aria-label="Đóng menu" className="fixed inset-0 z-30 bg-ink/35 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)} />}
    <aside className={`fixed inset-y-0 left-0 z-40 flex w-[252px] flex-col border-r border-white/[.06] bg-[radial-gradient(circle_at_20%_0%,rgba(183,31,85,.18),transparent_30%),linear-gradient(180deg,#241b20_0%,#1d171b_100%)] px-4 py-5 text-white shadow-[18px_0_42px_rgba(41,25,33,.06)] transition-transform lg:sticky lg:top-0 lg:h-screen ${mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}><SidebarContent close={() => setMobileOpen(false)} onLogout={onLogout} chatUnreadCount={chatUnreadCount} roles={roles} /></aside>
    <div className="min-w-0">
      <header className="sticky top-0 z-20 flex min-h-[74px] items-center gap-4 border-b border-[#e6dbd6]/80 bg-[#faf7f5]/82 px-5 shadow-[0_5px_18px_rgba(50,31,39,.025)] backdrop-blur-xl md:px-8">
        <button aria-label="Mở menu" className="rounded-xl border bg-white p-2.5 lg:hidden" onClick={() => setMobileOpen(true)}><Menu size={19} /></button>
        {location.pathname !== homePath && <button aria-label="Quay lại màn trước" title="Quay lại" className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#e1d7d2] bg-white/90 px-3 text-[12px] font-bold text-[#65585d] shadow-sm transition hover:-translate-x-0.5 hover:border-[#cdbfba] hover:bg-white" onClick={goBack}><ArrowLeft size={16} /><span className="hidden xl:inline">Quay lại</span></button>}
        <div><p className="text-[9px] font-extrabold tracking-[.16em] text-brand-500">{todayLabel}</p><h1 className="mt-1 text-[17px] font-extrabold tracking-[-.025em]">{titles[location.pathname] ?? 'HP Fitness'}</h1></div>
        <div className="ml-auto hidden items-center gap-2 md:flex">
          <div className="relative">
            <SearchInput className="w-64 bg-white/90" value={globalSearch} onChange={(event) => setGlobalSearch(event.target.value)} onClear={() => setGlobalSearch('')} onKeyDown={(event) => { if (event.key === 'Escape') setGlobalSearch(''); }} placeholder="Tìm khách, PT, booking..." />
            {searchText ? <div className="absolute right-0 top-12 z-50 w-[360px] overflow-hidden rounded-2xl border border-[#e2d7d2] bg-white shadow-[0_18px_50px_rgba(45,28,36,.16)]">
              <div className="border-b px-4 py-2.5 text-[9px] font-extrabold tracking-[.14em] text-[#94878c]">{searchResults.length} KẾT QUẢ</div>
              {searchResults.length ? searchResults.map((item) => <button className="flex w-full items-center gap-3 border-b px-4 py-3 text-left last:border-0 hover:bg-brand-50/40" key={item.id} onClick={() => { navigate(item.to); setGlobalSearch(''); }}>
                <span className="min-w-16 rounded-lg bg-[#f5efec] px-2 py-1 text-center text-[8px] font-extrabold uppercase tracking-[.08em] text-brand-500">{item.type}</span>
                <span className="min-w-0"><strong className="block truncate text-[12px]">{item.title}</strong><small className="mt-0.5 block truncate text-[9px] text-[#91858a]">{item.detail}</small></span>
              </button>) : <p className="px-4 py-8 text-center text-[11px] text-[#91858a]">Không tìm thấy dữ liệu phù hợp.</p>}
            </div> : null}
          </div>
          <button className="h-10 rounded-xl border border-[#e1d7d2] bg-white/90 px-4 text-[12px] font-bold shadow-sm" onClick={() => navigate('/schedule')}>Tuần này</button>
          <button aria-label="Mở trung tâm thông báo" className="relative grid size-10 place-items-center rounded-xl border border-[#e1d7d2] bg-white/90 text-[#75686d] shadow-sm" onClick={() => navigate('/notifications')}><Bell size={16} />{unreadNotificationCount > 0 ? <span className="absolute -right-1 -top-1 grid min-w-5 place-items-center rounded-full bg-[#ef765f] px-1 py-0.5 text-[8px] font-black text-white ring-2 ring-white">{Math.min(unreadNotificationCount, 99)}</span> : null}</button>
        </div>
      </header>
      <motion.main key={location.pathname} initial={{ opacity: .82, y: 5 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: .18, ease: 'easeOut' }} className="mx-auto w-full max-w-[1540px] p-5 md:p-8"><Outlet /></motion.main>
    </div>
  </div>;
}
