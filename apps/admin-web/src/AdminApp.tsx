import { lazy, Suspense, useEffect, useState, type ReactElement } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { AdminStoreProvider } from './store/AdminStore';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { backend, getStoredSession, onSessionExpired, saveSession, type AuthSession } from './services/api';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const FrontDeskPage = lazy(() => import('./pages/FrontDeskPage').then((module) => ({ default: module.FrontDeskPage })));
const PeoplePage = lazy(() => import('./pages/PeoplePage').then((module) => ({ default: module.PeoplePage })));
const PackagesPage = lazy(() => import('./pages/PackagesPage').then((module) => ({ default: module.PackagesPage })));
const PackageTransferPage = lazy(() => import('./pages/PackageTransferPage').then((module) => ({ default: module.PackageTransferPage })));
const PaymentsPage = lazy(() => import('./pages/PaymentsPage').then((module) => ({ default: module.PaymentsPage })));
const AssessmentsPage = lazy(() => import('./pages/AssessmentsPage').then((module) => ({ default: module.AssessmentsPage })));
const PtScheduleRequestsPage = lazy(() => import('./pages/PtScheduleRequestsPage').then((module) => ({ default: module.PtScheduleRequestsPage })));
const CoachRequestsPage = lazy(() => import('./pages/CoachRequestsPage').then((module) => ({ default: module.CoachRequestsPage })));
const WeeklyDemandPage = lazy(() => import('./pages/WeeklyDemandPage').then((module) => ({ default: module.WeeklyDemandPage })));
const PtAssignmentPage = lazy(() => import('./pages/PtAssignmentPage').then((module) => ({ default: module.PtAssignmentPage })));
const ScheduleBookingsPage = lazy(() => import('./pages/ScheduleBookingsPage').then((module) => ({ default: module.ScheduleBookingsPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((module) => ({ default: module.ReportsPage })));
const RetentionPage = lazy(() => import('./pages/RetentionPage').then((module) => ({ default: module.RetentionPage })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then((module) => ({ default: module.NotificationsPage })));
const AdminChatPage = lazy(() => import('./pages/AdminChatPage').then((module) => ({ default: module.AdminChatPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage').then((module) => ({ default: module.AuditLogsPage })));
const ErrorLogsPage = lazy(() => import('./pages/ErrorLogsPage').then((module) => ({ default: module.ErrorLogsPage })));

function PageLoader() {
  return <div className="grid min-h-[50vh] place-items-center"><div className="text-center"><span className="mx-auto block size-9 animate-spin rounded-full border-4 border-brand-100 border-t-brand-500" /><p className="mt-3 text-sm font-semibold text-[#817479]">Đang tải dữ liệu vận hành...</p></div></div>;
}

function LegacyCoachesRedirect() {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set('view', 'coaches');
  return <Navigate to={`/customers?${params.toString()}`} replace />;
}

const receptionistRoutes = new Set(['/front-desk', '/customers', '/coaches', '/pt-schedules', '/orders', '/schedule', '/notifications', '/chat']);

function RoleRoute({ roles, children }: { roles: string[]; children: ReactElement }) {
  const { pathname } = useLocation();
  const isReceptionistOnly = roles.includes('RECEPTIONIST') && !roles.includes('ADMIN');
  if (isReceptionistOnly && !receptionistRoutes.has(pathname)) return <Navigate to="/front-desk" replace />;
  return children;
}

export default function AdminApp() {
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());
  const [roles, setRoles] = useState<string[]>([]);
  const [checking, setChecking] = useState(Boolean(session));
  useEffect(() => {
    if (!session) { setRoles([]); setChecking(false); return; }
    backend.me().then((account) => {
      if (!account.roles.includes('ADMIN') && !account.roles.includes('RECEPTIONIST')) {
        saveSession(null);
        setSession(null);
        setRoles([]);
        return;
      }
      setRoles(account.roles);
    }).catch(() => { saveSession(null); setSession(null); }).finally(() => setChecking(false));
  }, [session]);
  useEffect(() => onSessionExpired(() => {
    saveSession(null);
    setSession(null);
  }), []);
  const logout = async () => {
    const current = getStoredSession();
    try {
      if (current) await backend.logout(current.refreshToken);
    } finally {
      saveSession(null);
      setSession(null);
    }
  };
  if (checking) return <PageLoader />;
  if (!session) return <AdminLoginPage onAuthenticated={(nextSession) => { saveSession(nextSession); setSession(nextSession); }} />;
  const isReceptionistOnly = roles.includes('RECEPTIONIST') && !roles.includes('ADMIN');
  const homePath = isReceptionistOnly ? '/front-desk' : '/dashboard';
  return <AdminStoreProvider><Suspense fallback={<PageLoader />}><Routes><Route element={<AppShell onLogout={logout} roles={roles} />}>
    <Route index element={<Navigate to={homePath} replace />} />
    <Route path="/front-desk" element={<RoleRoute roles={roles}><FrontDeskPage /></RoleRoute>} />
    <Route path="/dashboard" element={<RoleRoute roles={roles}><DashboardPage /></RoleRoute>} />
    <Route path="/customers" element={<RoleRoute roles={roles}><PeoplePage roles={roles} /></RoleRoute>} />
    <Route path="/packages" element={<RoleRoute roles={roles}><PackagesPage /></RoleRoute>} />
    <Route path="/package-transfers" element={<RoleRoute roles={roles}><PackageTransferPage /></RoleRoute>} />
    <Route path="/payments" element={<RoleRoute roles={roles}><PaymentsPage /></RoleRoute>} />
    <Route path="/assessments" element={<RoleRoute roles={roles}><AssessmentsPage /></RoleRoute>} />
    <Route path="/pt-schedules" element={<RoleRoute roles={roles}><PtScheduleRequestsPage /></RoleRoute>} />
    <Route path="/orders" element={<RoleRoute roles={roles}><CoachRequestsPage /></RoleRoute>} />
    <Route path="/demand" element={<RoleRoute roles={roles}><WeeklyDemandPage /></RoleRoute>} />
    <Route path="/assignments" element={<RoleRoute roles={roles}><PtAssignmentPage /></RoleRoute>} />
    <Route path="/schedule" element={<RoleRoute roles={roles}><ScheduleBookingsPage /></RoleRoute>} />
    <Route path="/coaches" element={<RoleRoute roles={roles}><LegacyCoachesRedirect /></RoleRoute>} />
    <Route path="/crm/retention" element={<RoleRoute roles={roles}><RetentionPage /></RoleRoute>} />
    <Route path="/reports" element={<RoleRoute roles={roles}><ReportsPage /></RoleRoute>} />
    <Route path="/notifications" element={<RoleRoute roles={roles}><NotificationsPage /></RoleRoute>} />
    <Route path="/chat" element={<RoleRoute roles={roles}><AdminChatPage /></RoleRoute>} />
    <Route path="/settings" element={<RoleRoute roles={roles}><SettingsPage /></RoleRoute>} />
    <Route path="/audit" element={<RoleRoute roles={roles}><AuditLogsPage /></RoleRoute>} />
    <Route path="/error-logs" element={<RoleRoute roles={roles}><ErrorLogsPage /></RoleRoute>} />
    <Route path="*" element={<Navigate to={homePath} replace />} />
  </Route></Routes></Suspense></AdminStoreProvider>;
}
