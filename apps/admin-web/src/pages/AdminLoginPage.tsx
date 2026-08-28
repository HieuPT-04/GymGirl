import { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { apiErrorMessage, backend, saveSession, type AuthSession } from '../services/api';

export function AdminLoginPage({ onAuthenticated }: { onAuthenticated: (session: AuthSession) => void }) {
  const [phone, setPhone] = useState('');
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pendingSession, setPendingSession] = useState<AuthSession | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const deviceId = 'women-gym-admin-web';

  const login = async () => {
    if (phone.trim().length < 9) return setMessage('Nhập số điện thoại hợp lệ.');
    if (passwordVisible && password.length < 6) return setMessage('Nhập mật khẩu ít nhất 6 ký tự.');
    setBusy(true); setMessage('');
    try {
      const session = await backend.login(phone.trim(), passwordVisible ? password : null, deviceId);
      saveSession(session);
      const account = await backend.me();
      if (!account.roles.includes('ADMIN') && !account.roles.includes('RECEPTIONIST')) {
        try {
          await backend.logout(session.refreshToken);
        } catch {
          // Không giữ phiên cục bộ nếu tài khoản không có quyền Admin.
        }
        saveSession(null);
        setMessage('Số điện thoại này không có quyền vào hệ thống vận hành.');
        return;
      }
      if (session.passwordChangeRequired) {
        setPendingSession(session);
        setMessage('Đăng nhập lần đầu: đổi mật khẩu mới để tiếp tục.');
        return;
      }
      onAuthenticated(session);
    } catch (error) {
      saveSession(null);
      const errorMessage = apiErrorMessage(error);
      if (errorMessage.includes('vui lòng nhập mật khẩu')) {
        setPasswordVisible(true);
      }
      setMessage(errorMessage);
    } finally { setBusy(false); }
  };

  const changePassword = async () => {
    if (!pendingSession) return;
    if (newPassword.length < 6) return setMessage('Mật khẩu mới phải từ 6 ký tự.');
    if (newPassword !== confirmPassword) return setMessage('Nhập lại mật khẩu mới chưa khớp.');
    setBusy(true); setMessage('');
    try {
      saveSession(pendingSession);
      await backend.changePassword(passwordVisible ? password : null, newPassword);
      const nextSession = { ...pendingSession, passwordChangeRequired: false };
      saveSession(nextSession);
      onAuthenticated(nextSession);
    } catch (error) {
      setMessage(apiErrorMessage(error));
    } finally { setBusy(false); }
  };

  return <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_90%_0%,rgba(218,61,111,.16),transparent_35%),#f9f5f2] p-5">
    <section className="w-full max-w-[430px] rounded-[30px] border border-white bg-white/90 p-8 shadow-[0_25px_80px_rgba(69,38,49,.13)]">
      <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-[#991746] text-white shadow-[0_12px_24px_rgba(190,30,86,.28)]"><ShieldCheck size={24} /></span>
      <p className="mt-7 text-[11px] font-extrabold tracking-[.17em] text-brand-500">HP FITNESS · ADMIN</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-[-.05em] text-ink">{pendingSession ? 'Đổi mật khẩu' : 'Đăng nhập vận hành'}</h1>
      <p className="mt-3 text-sm leading-6 text-[#82767b]">{pendingSession ? 'Tạo mật khẩu riêng trước khi vào hệ thống.' : passwordVisible ? 'Nhập số điện thoại và mật khẩu đã tạo.' : 'Lần đầu đăng nhập chỉ cần số điện thoại đã được cấp quyền.'}</p>
      {!pendingSession ? <>
        <label className="mt-7 block text-xs font-bold text-[#55484d]">Số điện thoại</label>
        <input value={phone} disabled={busy} onChange={(event) => setPhone(event.target.value)} placeholder="090 123 4567" className="mt-2 h-12 w-full rounded-xl border border-[#e4d9d5] bg-white px-4 text-sm font-medium outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 disabled:bg-[#f7f2f0]" />
        {passwordVisible && <>
          <label className="mt-5 block text-xs font-bold text-[#55484d]">Mật khẩu</label>
          <input value={password} disabled={busy} onChange={(event) => setPassword(event.target.value)} type="password" placeholder="Nhập mật khẩu" className="mt-2 h-12 w-full rounded-xl border border-[#e4d9d5] bg-white px-4 text-sm font-medium outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 disabled:bg-[#f7f2f0]" />
        </>}
      </> : <>
        <label className="mt-7 block text-xs font-bold text-[#55484d]">Mật khẩu mới</label>
        <input autoFocus value={newPassword} disabled={busy} onChange={(event) => setNewPassword(event.target.value)} type="password" placeholder="Nhập mật khẩu mới" className="mt-2 h-12 w-full rounded-xl border border-[#e4d9d5] bg-white px-4 text-sm font-medium outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100" />
        <label className="mt-5 block text-xs font-bold text-[#55484d]">Nhập lại mật khẩu mới</label>
        <input value={confirmPassword} disabled={busy} onChange={(event) => setConfirmPassword(event.target.value)} type="password" placeholder="Nhập lại mật khẩu mới" className="mt-2 h-12 w-full rounded-xl border border-[#e4d9d5] bg-white px-4 text-sm font-medium outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100" />
      </>}
      {message && <p className="mt-4 text-sm leading-5 text-[#b44d45]">{message}</p>}
      <button disabled={busy} onClick={pendingSession ? changePassword : login} className="mt-6 h-12 w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 text-sm font-extrabold text-white shadow-[0_12px_24px_rgba(190,30,86,.23)] transition hover:-translate-y-0.5 disabled:opacity-60">{busy ? 'Đang xử lý…' : pendingSession ? 'Tạo mật khẩu & vào hệ thống' : passwordVisible ? 'Đăng nhập' : 'Tiếp tục'}</button>
    </section>
  </main>;
}
