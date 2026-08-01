import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FadeUp, PressScale, SectionTitle } from '../components/Primitives';
import type { BackendCustomerProfile } from '../services/backendApi';
import { colors, fonts, radii } from '../theme';

export function CustomerAccountScreen({ packageStatus, onSwitchRole, onLogoutAll, profile }: { packageStatus: string; onSwitchRole: () => void; onLogoutAll: () => void; profile?: BackendCustomerProfile | null }) {
  const customer = profile?.customer;
  const activePackage = profile?.currentPackage;
  const initials = (customer?.fullName ?? 'Khách hàng').split(/\s+/).filter(Boolean).slice(-2).map((part) => part[0]).join('').toUpperCase();
  const displayPhone = customer?.phone?.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') ?? 'Chưa cập nhật';
  const health = customer?.healthProfile;
  const birthDate = customer?.dateOfBirth ? customer.dateOfBirth.split('-').reverse().join('.') : 'Chưa cập nhật';
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <FadeUp>
        <Text style={styles.kicker}>TÀI KHOẢN</Text>
        <View style={styles.profileCard}>
          <View style={styles.profileHalo} />
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.profileCopy}>
            <Text style={styles.name}>{customer?.fullName ?? 'Khách hàng'}</Text>
            <Text style={styles.phone}>{displayPhone}</Text>
            <View style={styles.memberBadge}><View style={styles.memberDot} /><Text style={styles.memberBadgeText}>THÀNH VIÊN</Text></View>
          </View>
          <Text style={styles.profileArrow}>›</Text>
        </View>
      </FadeUp>

      <FadeUp delay={90} style={styles.section}>
        <SectionTitle title="Hồ sơ tập luyện" />
        <View style={styles.infoCard}>
          {[
            ['Ngày sinh', birthDate],
            ['Mục tiêu', activePackage?.goal?.note ?? 'Chưa cập nhật'],
            ['Sức khỏe', health?.healthNote ?? health?.medicalConditions ?? 'Không có lưu ý'],
            ['Gói hiện tại', activePackage ? `${activePackage.planName} · ${activePackage.totalSessions} buổi` : 'Chưa có gói đang hoạt động', 'PACKAGE'],
            ['PT hướng dẫn', 'Được phân theo từng buổi tập', 'COACH'],
          ].map(([label, value], index, items) => (
            <View key={label} style={[styles.infoRow, index < items.length - 1 && styles.infoBorder]}>
              <View style={styles.infoCopy}><Text style={styles.infoLabel}>{label}</Text><Text style={styles.infoValue}>{value}</Text></View>
              {label === 'Gói hiện tại' ? <View style={styles.packageGlyph}><Text style={styles.packageGlyphText}>{activePackage?.totalSessions ?? '—'}</Text></View> : null}
            </View>
          ))}
        </View>
      </FadeUp>

      <FadeUp delay={140} style={styles.packageStatusCard}>
        <View style={styles.statusHeader}><Text style={styles.statusEyebrow}>TRẠNG THÁI GÓI</Text><View style={[styles.statusPill, packageStatus !== 'ACTIVE' && styles.statusPillMuted]}><View style={[styles.statusDot, packageStatus !== 'ACTIVE' && styles.statusDotMuted]} /><Text style={[styles.statusPillText, packageStatus !== 'ACTIVE' && styles.statusPillTextMuted]}>{packageStatus === 'ACTIVE' ? 'ĐANG HIỆU LỰC' : packageStatus === 'NO_PACKAGE' ? 'CHƯA CÓ GÓI' : packageStatus}</Text></View></View>
        <Text style={styles.statusTitle}>{packageStatus === 'ACTIVE' ? 'Gói tập của bạn đang sẵn sàng.' : 'Gói tập đang chờ cập nhật.'}</Text>
        <Text style={styles.statusDescription}>{packageStatus === 'ACTIVE' ? 'PT sẽ được phòng gym phân cho từng buổi bạn đã đăng ký.' : 'Theo dõi thông báo để biết bước tiếp theo của hành trình.'}</Text>
      </FadeUp>

      <FadeUp delay={200} style={styles.actions}>
        <PressScale onPress={onSwitchRole} style={styles.switchButton}>
          <Text style={styles.switchText}>Đăng xuất và đổi vai trò</Text><Text style={styles.switchArrow}>→</Text>
        </PressScale>
        <PressScale onPress={onLogoutAll} style={styles.logoutButton}>
          <Text style={styles.logoutText}>Đăng xuất khỏi tất cả thiết bị</Text>
        </PressScale>
      </FadeUp>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 120,
  },
  kicker: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.8,
    marginBottom: 14,
  },
  profileCard: {
    borderRadius: radii.lg,
    backgroundColor: colors.ink,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
    minHeight: 128,
  },
  profileHalo: {
    position: 'absolute',
    width: 168,
    height: 168,
    borderRadius: 84,
    backgroundColor: colors.berryDeep,
    opacity: 0.6,
    right: -82,
    top: -84,
  },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 22,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 18,
  },
  profileCopy: {
    flex: 1,
    marginLeft: 14,
  },
  name: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 23,
  },
  phone: {
    color: 'rgba(255,255,255,0.62)',
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 3,
  },
  memberBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
  },
  memberDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.coral,
  },
  memberBadgeText: {
    color: 'rgba(255,255,255,0.66)',
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1,
  },
  profileArrow: {
    color: 'rgba(255,255,255,0.64)',
    fontFamily: fonts.regular,
    fontSize: 30,
    lineHeight: 30,
  },
  section: {
    marginTop: 26,
  },
  infoCard: {
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 18,
  },
  infoRow: {
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoCopy: {
    flex: 1,
  },
  infoBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  infoLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  infoValue: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginTop: 4,
  },
  packageGlyph: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.berrySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 12,
  },
  packageGlyphText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 12,
  },
  packageStatusCard: {
    marginTop: 14,
    borderRadius: radii.lg,
    backgroundColor: colors.berrySoft,
    padding: 18,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  statusEyebrow: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.2,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  statusPillMuted: {
    backgroundColor: colors.surfaceWarm,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.success,
  },
  statusDotMuted: {
    backgroundColor: colors.muted,
  },
  statusPillText: {
    color: colors.success,
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 0.4,
  },
  statusPillTextMuted: {
    color: colors.muted,
  },
  statusTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 18,
    marginTop: 17,
  },
  statusDescription: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 5,
  },
  actions: {
    gap: 10,
    marginTop: 22,
  },
  switchButton: {
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.berry,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 9,
  },
  switchText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  switchArrow: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 17,
    lineHeight: 18,
  },
  logoutButton: {
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoutText: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
});
