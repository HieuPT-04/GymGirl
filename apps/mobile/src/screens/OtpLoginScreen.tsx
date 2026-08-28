import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { PressScale } from '../components/Primitives';
import { backendRoleFor, type MobileRole } from '../domain/roles';
import { AuthSession, backend, mobileDeviceId } from '../services/backendApi';
import { colors, fonts } from '../theme';

const roleLabel: Record<MobileRole, string> = {
  customer: 'Khách hàng',
  pt: 'PT',
};

function UserIcon() {
  return (
    <Svg width={38} height={38} viewBox="0 0 38 38" fill="none">
      <Path d="M19 18.2a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z" stroke="#E83E6F" strokeWidth={2.2} />
      <Path d="M7.5 33.5v-2.1c0-5.5 4.6-9.9 10.2-9.9h2.6c5.6 0 10.2 4.4 10.2 9.9v2.1" stroke="#E83E6F" strokeWidth={2.2} strokeLinecap="round" />
    </Svg>
  );
}

function PhoneIcon() {
  return (
    <Svg width={23} height={23} viewBox="0 0 24 24" fill="none">
      <Path d="M7.1 3.7 9.4 8a1.4 1.4 0 0 1-.2 1.6l-1.3 1.3a14.8 14.8 0 0 0 5.2 5.2l1.3-1.3a1.4 1.4 0 0 1 1.6-.2l4.3 2.3a1.4 1.4 0 0 1 .7 1.4v2a1.7 1.7 0 0 1-1.7 1.7C9.8 22 2 14.2 2 4.7A1.7 1.7 0 0 1 3.7 3h2a1.4 1.4 0 0 1 1.4.7Z" stroke="#E83E6F" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function ButtonGradient() {
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="otpButton" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#EA3D70" />
          <Stop offset="1" stopColor="#D92D62" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#otpButton)" />
    </Svg>
  );
}

export function OtpLoginScreen({ role, onBack, onSuccess }: { role: MobileRole; onBack: () => void; onSuccess: (session: AuthSession) => void }) {
  const { height } = useWindowDimensions();
  const [phone, setPhone] = useState('');
  const [phoneFocused, setPhoneFocused] = useState(false);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pendingSession, setPendingSession] = useState<AuthSession | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const cardTopSpacing = Math.max(54, Math.min(height * 0.12, 112));

  const login = async () => {
    if (phone.trim().length < 9) {
      setMessage('Nhập số điện thoại hợp lệ.');
      return;
    }
    if (passwordVisible && password.length < 6) {
      setMessage('Nhập mật khẩu ít nhất 6 ký tự.');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const session = await backend.login(phone.trim(), passwordVisible ? password : null, mobileDeviceId);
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
      if (session.passwordChangeRequired || account.passwordChangeRequired) {
        setPendingSession(session);
        setMessage('Đăng nhập lần đầu: đổi mật khẩu mới để tiếp tục.');
        return;
      }
      onSuccess(session);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Không đăng nhập được.';
      if (errorMessage.includes('vui lòng nhập mật khẩu')) {
        setPasswordVisible(true);
      }
      setMessage(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async () => {
    if (!pendingSession) return;
    if (newPassword.length < 6) {
      setMessage('Mật khẩu mới phải ít nhất 6 ký tự.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setMessage('Nhập lại mật khẩu mới chưa khớp.');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      await backend.changePassword(passwordVisible ? password : null, newPassword, pendingSession);
      onSuccess({ ...pendingSession, passwordChangeRequired: false });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Không đổi được mật khẩu.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardView}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 24}
    >
        <ScrollView
          bounces={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingTop: cardTopSpacing }]}
        >
          <View style={styles.card}>
            <View style={styles.userIcon}><UserIcon /></View>
            <Text style={styles.title}>{pendingSession ? 'Đổi mật khẩu' : role === 'customer' ? 'Khách Hàng' : 'PT'}</Text>
            <Text style={styles.copy}>
              {pendingSession ? 'Tạo mật khẩu riêng cho tài khoản trước khi sử dụng.' : passwordVisible ? 'Nhập số điện thoại và mật khẩu đã tạo.' : 'Lần đầu đăng nhập chỉ cần số điện thoại.'}
            </Text>

            <View style={styles.form}>
              {!pendingSession ? (
                <>
                <Text style={styles.label}>Số điện thoại</Text>
                <View style={[styles.phoneInput, phoneFocused && styles.inputFocused]}>
                  <View style={styles.phoneIcon}><PhoneIcon /></View>
                  <TextInput
                    value={phone}
                    onChangeText={setPhone}
                    onFocus={() => setPhoneFocused(true)}
                    onBlur={() => setPhoneFocused(false)}
                    placeholder="090 123 4567"
                    placeholderTextColor="#B3ACAE"
                  keyboardType="phone-pad"
                  textContentType="telephoneNumber"
                  autoComplete="tel"
                  returnKeyType="next"
                  editable={!loading}
                  style={styles.phoneField}
                />
                </View>
                {passwordVisible ? <>
                  <Text style={[styles.label, styles.passwordLabel]}>Mật khẩu</Text>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Nhập mật khẩu"
                    placeholderTextColor="#B3ACAE"
                    secureTextEntry
                    textContentType="password"
                    autoComplete="password"
                    returnKeyType="done"
                    selectTextOnFocus
                    onSubmitEditing={() => void login()}
                    editable={!loading}
                    style={styles.input}
                  />
                </> : null}
                </>
              ) : (
                <>
                <Text style={styles.label}>Mật khẩu mới</Text>
                <TextInput
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Nhập mật khẩu mới"
                  placeholderTextColor="#B3ACAE"
                  secureTextEntry
                  textContentType="newPassword"
                  autoComplete="password-new"
                  returnKeyType="next"
                  editable={!loading}
                  style={styles.input}
                />
                <Text style={[styles.label, styles.passwordLabel]}>Nhập lại mật khẩu mới</Text>
                <TextInput
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Nhập lại mật khẩu mới"
                  placeholderTextColor="#B3ACAE"
                  secureTextEntry
                  textContentType="newPassword"
                  autoComplete="password-new"
                  returnKeyType="done"
                  onSubmitEditing={() => void changePassword()}
                  editable={!loading}
                  style={styles.input}
                />
                </>
              )}
            </View>

            {message ? <Text style={styles.message}>{message}</Text> : null}

            <PressScale
              onPress={pendingSession ? changePassword : login}
              disabled={loading}
              containerStyle={styles.primaryContainer}
              style={[styles.primary, loading && styles.disabled]}
            >
              <ButtonGradient />
              {loading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryText}>{pendingSession ? 'Tạo mật khẩu & vào app' : passwordVisible ? 'Đăng nhập' : 'Tiếp tục'}</Text>}
            </PressScale>

            <PressScale onPress={onBack} style={styles.back}>
              <Text style={styles.backArrow}>←</Text>
              <Text style={styles.backText}>Quay lại chọn vai trò</Text>
            </PressScale>
          </View>
        </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingBottom: 260 },
  card: {
    width: '100%',
    maxWidth: 382,
    alignSelf: 'center',
    paddingHorizontal: 28,
    paddingTop: 27,
    paddingBottom: 24,
    borderRadius: 26,
    borderWidth: 1,
    borderColor: '#F6D9DF',
    backgroundColor: '#FFFCFA',
    shadowColor: '#A86A79',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.08,
    shadowRadius: 18,
    elevation: 2,
  },
  userIcon: { width: 66, height: 66, borderRadius: 33, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', backgroundColor: '#FCE8EC', marginBottom: 14 },
  title: { color: '#202020', fontFamily: fonts.bold, fontSize: 29, lineHeight: 35, textAlign: 'center' },
  copy: { color: '#777270', fontFamily: fonts.regular, fontSize: 15, lineHeight: 22, textAlign: 'center', maxWidth: 285, alignSelf: 'center', marginTop: 7 },
  form: { marginTop: 24 },
  label: { color: '#202020', fontFamily: fonts.medium, fontSize: 15, lineHeight: 20, marginBottom: 8 },
  passwordLabel: { marginTop: 14 },
  phoneInput: { height: 56, borderRadius: 16, borderWidth: 1, borderColor: '#F3CDD7', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  inputFocused: { borderColor: '#E83E6F', borderWidth: 1.5 },
  phoneIcon: { width: 48, alignItems: 'center', justifyContent: 'center' },
  phoneField: { flex: 1, height: 54, paddingLeft: 0, paddingRight: 16, color: '#202020', fontFamily: fonts.medium, fontSize: 16 },
  input: { height: 56, borderRadius: 16, borderWidth: 1, borderColor: '#F3CDD7', backgroundColor: '#FFFFFF', paddingHorizontal: 16, color: '#202020', fontFamily: fonts.medium, fontSize: 16 },
  message: { color: '#C72E5A', fontFamily: fonts.medium, fontSize: 12, lineHeight: 17, textAlign: 'center', marginTop: 12 },
  primaryContainer: { width: '100%', marginTop: 18 },
  primary: { height: 56, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: '#FFFFFF', fontFamily: fonts.semiBold, fontSize: 17, lineHeight: 22 },
  disabled: { opacity: 0.6 },
  secondaryActions: { alignItems: 'center', marginTop: 8 },
  textButton: { paddingVertical: 10, paddingHorizontal: 14 },
  textButtonLabel: { color: '#D92D62', fontFamily: fonts.semiBold, fontSize: 13 },
  back: { minHeight: 44, marginTop: 10, alignSelf: 'center', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, paddingHorizontal: 12 },
  backArrow: { color: '#E83E6F', fontFamily: fonts.medium, fontSize: 21, lineHeight: 24 },
  backText: { color: '#777270', fontFamily: fonts.medium, fontSize: 14, lineHeight: 20 },
});
