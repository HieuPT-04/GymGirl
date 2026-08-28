import { lazy, Suspense, useEffect, useState } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppShell } from './app/AppShell';
import { AdminStoreProvider } from './store/AdminStore';
import { AdminLoginPage } from './pages/AdminLoginPage';
import { backend, getStoredSession, onSessionExpired, saveSession, type AuthSession } from './services/api';

const DashboardPage = lazy(() => import('./pages/DashboardPage').then((module) => ({ default: module.DashboardPage })));
const PeoplePage = lazy(() => import('./pages/PeoplePage').then((module) => ({ default: module.PeoplePage })));
const PackagesPage = lazy(() => import('./pages/PackagesPage').then((module) => ({ default: module.PackagesPage })));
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

export default function AdminApp() {
  const [session, setSession] = useState<AuthSession | null>(() => getStoredSession());
  const [checking, setChecking] = useState(Boolean(session));
  useEffect(() => {
    if (!session) { setChecking(false); return; }
    backend.me().then((account) => {
      if (!account.roles.includes('ADMIN') && !account.roles.includes('RECEPTIONIST')) {
        saveSession(null);
        setSession(null);
      }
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
  return <AdminStoreProvider><Suspense fallback={<PageLoader />}><Routes><Route element={<AppShell onLogout={logout} />}>
    <Route index element={<Navigate to="/dashboard" replace />} />
    <Route path="/dashboard" element={<DashboardPage />} />
    <Route path="/customers" element={<PeoplePage />} />
    <Route path="/packages" element={<PackagesPage />} />
    <Route path="/payments" element={<PaymentsPage />} />
    <Route path="/assessments" element={<AssessmentsPage />} />
    <Route path="/pt-schedules" element={<PtScheduleRequestsPage />} />
    <Route path="/orders" element={<CoachRequestsPage />} />
    <Route path="/demand" element={<WeeklyDemandPage />} />
    <Route path="/assignments" element={<PtAssignmentPage />} />
    <Route path="/schedule" element={<ScheduleBookingsPage />} />
    <Route path="/coaches" element={<LegacyCoachesRedirect />} />
    <Route path="/crm/retention" element={<RetentionPage />} />
    <Route path="/reports" element={<ReportsPage />} />
    <Route path="/notifications" element={<NotificationsPage />} />
    <Route path="/chat" element={<AdminChatPage />} />
    <Route path="/settings" element={<SettingsPage />} />
    <Route path="/audit" element={<AuditLogsPage />} />
    <Route path="/error-logs" element={<ErrorLogsPage />} />
    <Route path="*" element={<Navigate to="/dashboard" replace />} />
  </Route></Routes></Suspense></AdminStoreProvider>;
}
