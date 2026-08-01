import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, View } from 'react-native';
import { BrandMark, PressScale } from '../components/Primitives';
import { backendRoleFor, type MobileRole } from '../domain/roles';
import { AuthSession, backend, mobileDeviceId } from '../services/backendApi';
import { colors, fonts, radii } from '../theme';

const roleLabel: Record<MobileRole, string> = {
  customer: 'Khách hàng',
  pt: 'Huấn luyện viên',
};

export function OtpLoginScreen({ role, onBack, onSuccess }: { role: MobileRole; onBack: () => void; onSuccess: (session: AuthSession) => void }) {
  const [phone, setPhone] = useState('');
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [resendAvailableAt, setResendAvailableAt] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const resendSeconds = resendAvailableAt
    ? Math.max(0, Math.ceil((new Date(resendAvailableAt).getTime() - now) / 1000))
    : 0;

  useEffect(() => {
    if (!challengeId || resendSeconds <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challengeId, resendSeconds]);

  const requestCode = async () => {
    if (phone.trim().length < 9) {
      setMessage('Nhập số điện thoại hợp lệ để nhận mã OTP.');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const challenge = await backend.requestOtp(phone.trim(), mobileDeviceId);
      setChallengeId(challenge.challengeId);
      setResendAvailableAt(challenge.resendAvailableAt);
      setNow(Date.now());
      setMessage(__DEV__ ? 'Mã OTP đã được tạo. Mã dùng trong môi trường dev là 123456.' : 'Mã OTP đã được gửi. Nhập mã để tiếp tục.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không thể gửi OTP.');
    } finally {
      setLoading(false);
    }
  };

  const verifyCode = async () => {
    if (!challengeId || code.trim().length < 4) {
      setMessage('Nhập mã OTP bạn vừa nhận.');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const session = await backend.verifyOtp(challengeId, code.trim(), mobileDeviceId);
      const account = await backend.me(session);
      if (!account.roles.includes(backendRoleFor(role))) {
        try {
          await backend.logout(session.refreshToken, session);
        } catch {
          // Phiên vừa tạo vẫn bị xóa cục bộ nếu Backend không thể thu hồi.
        }
        setMessage(`Số điện thoại này không có quyền ${roleLabel[role].toLowerCase()}. Hãy quay lại chọn đúng vai trò.`);
        return;
      }
      onSuccess(session);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Mã OTP không hợp lệ.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <View style={styles.brand}><BrandMark inverted /><Text style={styles.brandText}>WOMEN GYM</Text></View>
        <Text style={styles.kicker}>ĐĂNG NHẬP BẢO MẬT</Text>
        <Text style={styles.title}>Vào với vai trò {roleLabel[role].toLowerCase()}.</Text>
        <Text style={styles.copy}>Xác thực số điện thoại để sử dụng dữ liệu thật từ hệ thống.</Text>

        <Text style={styles.label}>Số điện thoại</Text>
        <TextInput
          value={phone}
          onChangeText={setPhone}
          placeholder="Ví dụ: 090 123 4567"
          placeholderTextColor={colors.muted}
          keyboardType="phone-pad"
          editable={!loading && !challengeId}
          style={[styles.input, challengeId ? styles.inputDisabled : null]}
        />
        {challengeId ? <>
          <Text style={styles.label}>Mã OTP</Text>
          <TextInput value={code} onChangeText={setCode} placeholder="Nhập mã OTP" placeholderTextColor={colors.muted} keyboardType="number-pad" maxLength={6} editable={!loading} style={styles.input} />
        </> : null}
        {message ? <Text style={styles.message}>{message}</Text> : null}

        <PressScale onPress={challengeId ? verifyCode : requestCode} disabled={loading} style={[styles.primary, loading ? styles.disabled : null]}>
          {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>{challengeId ? 'Xác nhận & vào ứng dụng' : 'Gửi mã OTP'}</Text>}
        </PressScale>
        {challengeId ? <>
          <PressScale
            onPress={requestCode}
            disabled={loading || resendSeconds > 0}
            style={[styles.textButton, resendSeconds > 0 ? styles.disabled : null]}
          >
            <Text style={styles.textButtonLabel}>{resendSeconds > 0 ? `Gửi lại sau ${resendSeconds}s` : 'Gửi lại mã OTP'}</Text>
          </PressScale>
          <PressScale onPress={() => { setChallengeId(null); setResendAvailableAt(null); setCode(''); setMessage(''); }} style={styles.changePhoneButton}><Text style={styles.changePhoneLabel}>Đổi số điện thoại</Text></PressScale>
        </> : null}
        <PressScale onPress={onBack} style={styles.back}><Text style={styles.backText}>← Quay lại chọn vai trò</Text></PressScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: colors.canvas },
  card: { backgroundColor: colors.ink, borderRadius: radii.xl, padding: 24 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 30 },
  brandText: { color: colors.white, fontFamily: fonts.bold, letterSpacing: 1.2, fontSize: 12 },
  kicker: { color: colors.coral, fontFamily: fonts.bold, fontSize: 10, letterSpacing: 1.5, marginBottom: 8 },
  title: { color: colors.white, fontFamily: fonts.semiBold, fontSize: 28, lineHeight: 33 },
  copy: { color: 'rgba(255,255,255,0.67)', fontFamily: fonts.regular, lineHeight: 20, fontSize: 13, marginTop: 10, marginBottom: 24 },
  label: { color: 'rgba(255,255,255,0.84)', fontFamily: fonts.medium, fontSize: 12, marginBottom: 7, marginTop: 10 },
  input: { borderRadius: radii.md, backgroundColor: colors.white, color: colors.ink, fontFamily: fonts.medium, height: 52, paddingHorizontal: 15, fontSize: 15 },
  inputDisabled: { opacity: 0.58 },
  message: { color: colors.coral, fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, marginTop: 13 },
  primary: { height: 52, borderRadius: radii.md, backgroundColor: colors.berry, alignItems: 'center', justifyContent: 'center', marginTop: 22 },
  disabled: { opacity: 0.62 }, primaryText: { color: colors.white, fontFamily: fonts.bold, fontSize: 15 },
  textButton: { alignSelf: 'center', paddingVertical: 16 }, textButtonLabel: { color: colors.coral, fontFamily: fonts.semiBold, fontSize: 13 },
  changePhoneButton: { alignSelf: 'center', paddingBottom: 12 },
  changePhoneLabel: { color: 'rgba(255,255,255,0.78)', fontFamily: fonts.medium, fontSize: 12 },
  back: { alignSelf: 'center', paddingTop: 5 }, backText: { color: 'rgba(255,255,255,0.67)', fontFamily: fonts.medium, fontSize: 13 },
});
