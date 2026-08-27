import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { backend, type AuthSession, apiErrorMessage, saveSession } from '../services/api';

type PendingOtp = { challengeId: string; phone: string; expiresAt: string; resendAvailableAt: string };
const OTP_STORAGE_KEY = 'women-gym-admin-pending-otp';

function getPendingOtp(): PendingOtp | null {
  try {
    const raw = sessionStorage.getItem(OTP_STORAGE_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as PendingOtp;
    if (new Date(value.expiresAt).getTime() <= Date.now()) { sessionStorage.removeItem(OTP_STORAGE_KEY); return null; }
    return { ...value, resendAvailableAt: value.resendAvailableAt ?? new Date().toISOString() };
  } catch { return null; }
}

export function AdminLoginPage({ onAuthenticated }: { onAuthenticated: (session: AuthSession) => void }) {
  const pending = getPendingOtp();
  const [phone, setPhone] = useState(pending?.phone ?? '');
  const [challenge, setChallenge] = useState<PendingOtp | null>(pending);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(pending ? 'Bạn đang có mã OTP còn hiệu lực. Nhập mã để tiếp tục.' : '');
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const deviceId = 'women-gym-admin-web';
  const resendSeconds = challenge
    ? Math.max(0, Math.ceil((new Date(challenge.resendAvailableAt).getTime() - now) / 1000))
    : 0;

  useEffect(() => {
    if (!challenge || resendSeconds <= 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [challenge, resendSeconds]);

  const requestOtp = async () => {
    if (phone.trim().length < 9) return setMessage('Nhập số điện thoại hợp lệ.');
    setBusy(true); setMessage('');
    try {
      const response = await backend.requestOtp(phone.trim(), deviceId);
      const next = { ...response, phone: phone.trim() };
      sessionStorage.setItem(OTP_STORAGE_KEY, JSON.stringify(next));
      setChallenge(next);
      setNow(Date.now());
      setMessage(import.meta.env.DEV ? 'Mã OTP đã được tạo. Mã dùng trong môi trường dev là 123456.' : 'Mã OTP đã được gửi.');
    } catch (error) {
      saveSession(null);
      setMessage(apiErrorMessage(error));
    } finally { setBusy(false); }
  };
  const verifyOtp = async () => {
    if (!challenge || code.trim().length < 4) return setMessage('Nhập mã OTP hợp lệ.');
    setBusy(true); setMessage('');
    try {
      const session = await backend.verifyOtp(challenge.challengeId, code.trim(), deviceId);
      saveSession(session);
      const account = await backend.me();
      if (!account.roles.includes('ADMIN')) {
        try {
          await backend.logout(session.refreshToken);
        } catch {
          // Không giữ phiên cục bộ nếu tài khoản không có quyền Admin.
        }
        saveSession(null);
        setMessage('Số điện thoại này không có quyền quản trị Admin.');
        return;
      }
      sessionStorage.removeItem(OTP_STORAGE_KEY);
      onAuthenticated(session);
    } catch (error) {
      saveSession(null);
      setMessage(apiErrorMessage(error));
    } finally { setBusy(false); }
  };
  const resetOtp = () => { sessionStorage.removeItem(OTP_STORAGE_KEY); setChallenge(null); setCode(''); setMessage(''); };

  return <main className="grid min-h-screen place-items-center bg-[radial-gradient(circle_at_90%_0%,rgba(218,61,111,.16),transparent_35%),#f9f5f2] p-5">
    <section className="w-full max-w-[430px] rounded-[30px] border border-white bg-white/90 p-8 shadow-[0_25px_80px_rgba(69,38,49,.13)]">
      <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-500 to-[#991746] text-white shadow-[0_12px_24px_rgba(190,30,86,.28)]"><ShieldCheck size={24} /></span>
      <p className="mt-7 text-[11px] font-extrabold tracking-[.17em] text-brand-500">HP FITNESS · ADMIN</p>
      <h1 className="mt-2 text-3xl font-extrabold tracking-[-.05em] text-ink">Đăng nhập vận hành</h1>
      <p className="mt-3 text-sm leading-6 text-[#82767b]">Xác thực bằng số điện thoại đã được cấp quyền quản trị.</p>
      <label className="mt-7 block text-xs font-bold text-[#55484d]">Số điện thoại</label>
      <input value={phone} disabled={Boolean(challenge) || busy} onChange={(event) => setPhone(event.target.value)} placeholder="090 123 4567" className="mt-2 h-12 w-full rounded-xl border border-[#e4d9d5] bg-white px-4 text-sm font-medium outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100 disabled:bg-[#f7f2f0]" />
      {challenge && <><label className="mt-5 block text-xs font-bold text-[#55484d]">Mã OTP</label><input autoFocus value={code} disabled={busy} onChange={(event) => setCode(event.target.value)} inputMode="numeric" maxLength={6} placeholder="Nhập mã 6 số" className="mt-2 h-12 w-full rounded-xl border border-[#e4d9d5] bg-white px-4 text-sm font-medium outline-none transition focus:border-brand-400 focus:ring-4 focus:ring-brand-100" /></>}
      {message && <p className="mt-4 text-sm leading-5 text-[#b44d45]">{message}</p>}
      <button disabled={busy} onClick={challenge ? verifyOtp : requestOtp} className="mt-6 h-12 w-full rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 text-sm font-extrabold text-white shadow-[0_12px_24px_rgba(190,30,86,.23)] transition hover:-translate-y-0.5 disabled:opacity-60">{busy ? 'Đang xử lý…' : challenge ? 'Xác nhận & vào hệ thống' : 'Gửi mã OTP'}</button>
      {challenge && <>
        <button disabled={busy || resendSeconds > 0} onClick={requestOtp} className="mt-4 w-full text-sm font-bold text-brand-600 disabled:text-[#aa9ea2]">
          {resendSeconds > 0 ? `Gửi lại sau ${resendSeconds}s` : 'Gửi lại mã OTP'}
        </button>
        <button disabled={busy} onClick={resetOtp} className="mt-3 w-full text-sm font-semibold text-[#75696d]">Đổi số điện thoại</button>
      </>}
    </section>
  </main>;
}
