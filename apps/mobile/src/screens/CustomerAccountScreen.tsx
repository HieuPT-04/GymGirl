import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { FadeUp, PressScale } from '../components/Primitives';
import type { BackendCustomerProfile } from '../services/backendApi';
import { colors, fonts, radii, shadow } from '../theme';

type ProfileIconName = 'calendar' | 'target' | 'health' | 'package' | 'coach';

type ProfileRowProps = {
  icon: ProfileIconName;
  label: string;
  value: string;
  accessory?: ReactNode;
  divider?: boolean;
  allowWrap?: boolean;
};

function Avatar({ initial }: { initial: string }) {
  return (
    <View style={styles.avatar}>
      <View style={styles.avatarTint} />
      <Text style={styles.avatarText}>{initial}</Text>
    </View>
  );
}

function ProfileIcon({ name }: { name: ProfileIconName }) {
  const common = {
    fill: 'none',
    stroke: colors.berry,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    strokeWidth: 1.8,
  };

  return (
    <View style={styles.iconBox}>
      <Svg width={18} height={18} viewBox="0 0 24 24">
        {name === 'calendar' ? (
          <G {...common}>
            <Rect x="3.5" y="5" width="17" height="15" rx="2.5" />
            <Path d="M7.5 3.5v3M16.5 3.5v3M3.5 9h17M8 13h2M14 13h2M8 16.5h2M14 16.5h2" />
          </G>
        ) : null}
        {name === 'target' ? (
          <G {...common}>
            <Circle cx="12" cy="12" r="8" />
            <Circle cx="12" cy="12" r="3.5" />
            <Path d="M12 2.5V5M12 19v2.5M2.5 12H5M19 12h2.5" />
          </G>
        ) : null}
        {name === 'health' ? (
          <G {...common}>
            <Path d="M12 21s7-3.8 7-10V5.8L12 3 5 5.8V11c0 6.2 7 10 7 10Z" />
            <Path d="M8.4 12h2.1l1.1-2.5 1.8 5 1.1-2.5h1.6" />
          </G>
        ) : null}
        {name === 'package' ? (
          <G {...common}>
            <Path d="m4 7 8-4 8 4-8 4-8-4Z" />
            <Path d="m4 7v10l8 4 8-4V7M12 11v10" />
          </G>
        ) : null}
        {name === 'coach' ? (
          <G {...common}>
            <Circle cx="12" cy="8" r="3.5" />
            <Path d="M5.5 20v-1.5a6.5 6.5 0 0 1 13 0V20M9 15.2V20M15 15.2V20" />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

function ProfileRow({ icon, label, value, accessory, divider = true, allowWrap = false }: ProfileRowProps) {
  return (
    <View style={[styles.infoRow, divider && styles.infoBorder]}>
      <ProfileIcon name={icon} />
      <View style={styles.infoCopy}>
        <Text style={styles.infoLabel}>{label}</Text>
        <Text style={styles.infoValue} numberOfLines={allowWrap ? 2 : 1} ellipsizeMode="tail">
          {value}
        </Text>
      </View>
      {accessory}
    </View>
  );
}

function StatusCheck() {
  return (
    <View style={styles.statusCheck}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <Path
          d="m5.5 12.5 4.1 4.1L18.7 7.5"
          fill="none"
          stroke={colors.berry}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2.2}
        />
      </Svg>
    </View>
  );
}

function LogoutIcon() {
  return (
    <View style={styles.logoutIconBox}>
      <Svg width={24} height={24} viewBox="0 0 24 24">
        <G
          fill="none"
          stroke={colors.berry}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={1.9}
        >
          <Path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10" />
          <Path d="M13 8.5 16.5 12 13 15.5M8.5 12h8" />
        </G>
      </Svg>
    </View>
  );
}

export function CustomerAccountScreen({
  packageStatus,
  onSwitchRole,
  profile,
}: {
  packageStatus: string;
  onSwitchRole: () => void;
  onLogoutAll: () => void;
  profile?: BackendCustomerProfile | null;
}) {
  const customer = profile?.customer;
  const activePackage = profile?.currentPackage;
  const displayName = customer?.fullName?.trim() || 'Khách hàng';
  const initial = displayName.charAt(0).toUpperCase();
  const displayPhone = customer?.phone?.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') ?? 'Chưa cập nhật';
  const health = customer?.healthProfile;
  const birthDate = customer?.dateOfBirth ? customer.dateOfBirth.split('-').reverse().join('.') : 'Chưa cập nhật';
  const goal = activePackage?.goal?.note?.trim() || 'Chưa cập nhật';
  const healthSummary = health?.healthNote?.trim() || health?.medicalConditions?.trim() || health?.injuryHistory?.trim() || 'Không có lưu ý';
  const packageName = activePackage?.planName.replace(/\s*[\/·]\s*tối đa.*$/i, '').trim();
  const packageSummary = activePackage ? `${packageName} · Tối đa ${activePackage.capacity} khách` : 'Chưa có gói đang hoạt động';
  const membershipLabel = packageStatus === 'ACTIVE' ? 'Thành viên' : 'Chưa có gói';
  const isPackageActive = packageStatus === 'ACTIVE';

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      bounces={false}
      alwaysBounceVertical={false}
      overScrollMode="never"
      contentContainerStyle={styles.content}
    >
      <FadeUp>
        <Text style={styles.kicker}>TÀI KHOẢN</Text>
        <View style={styles.profileCardShell}>
          <View style={styles.profileCard}>
            <View style={styles.profileTint} />
            <View style={styles.profileWaveBack} />
            <View style={styles.profileWaveFront} />
            <Avatar initial={initial} />
            <View style={styles.profileCopy}>
              <Text style={styles.name} numberOfLines={1} ellipsizeMode="tail">{displayName}</Text>
              <Text style={styles.phone}>{displayPhone}</Text>
              <View style={styles.memberBadge}>
                <View style={styles.memberDot} />
                <Text style={styles.memberBadgeText}>{membershipLabel}</Text>
              </View>
            </View>
            <View style={styles.profileArrowTarget}>
              <Text style={styles.profileArrow}>›</Text>
            </View>
          </View>
        </View>
      </FadeUp>

      <FadeUp delay={90} style={styles.section}>
        <Text style={styles.sectionTitle}>HỒ SƠ TẬP LUYỆN</Text>
        <View style={styles.infoCard}>
          <ProfileRow icon="calendar" label="Ngày sinh" value={birthDate} />
          <ProfileRow icon="target" label="Mục tiêu" value={goal} />
          <ProfileRow icon="health" label="Sức khỏe" value={healthSummary} />
          <ProfileRow
            icon="package"
            label="Gói hiện tại"
            value={packageSummary}
            allowWrap
            accessory={
              <View style={styles.packageBadge}>
                <Text style={styles.packageBadgeText}>{activePackage?.totalSessions ?? '—'}</Text>
                <Text style={styles.packageBadgeUnit}>buổi</Text>
              </View>
            }
          />
          <ProfileRow icon="coach" label="PT hướng dẫn" value="Được phân theo từng buổi tập" divider={false} allowWrap />
        </View>
      </FadeUp>

      <FadeUp delay={150} style={styles.statusCard}>
        <View style={styles.statusHeader}>
          <Text style={styles.statusEyebrow}>TRẠNG THÁI GÓI</Text>
          <View style={[styles.statusPill, !isPackageActive && styles.statusPillMuted]}>
            <View style={[styles.statusDot, !isPackageActive && styles.statusDotMuted]} />
            <Text style={[styles.statusPillText, !isPackageActive && styles.statusPillTextMuted]}>
              {isPackageActive ? 'ĐANG HIỆU LỰC' : 'CHƯA HIỆU LỰC'}
            </Text>
          </View>
        </View>
        <View style={styles.statusBody}>
          <View style={styles.statusCopy}>
            <Text style={styles.statusTitle}>
              {isPackageActive ? 'Gói tập đang hoạt động' : 'Gói tập đang chờ cập nhật'}
            </Text>
            <Text style={styles.statusDescription}>
              {isPackageActive
                ? 'PT được phân theo từng buổi bạn đăng ký.'
                : 'Theo dõi thông báo để biết bước tiếp theo của hành trình.'}
            </Text>
          </View>
          {isPackageActive ? <StatusCheck /> : null}
        </View>
      </FadeUp>

      <FadeUp delay={200} style={styles.logoutSection}>
        <PressScale onPress={onSwitchRole} style={styles.logoutCard}>
          <LogoutIcon />
          <View style={styles.logoutCopy}>
            <Text style={styles.logoutTitle}>Đăng xuất</Text>
            <Text style={styles.logoutSubtitle}>Thoát khỏi tài khoản hiện tại</Text>
          </View>
          <Text style={styles.logoutChevron}>›</Text>
        </PressScale>
      </FadeUp>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 120 },
  kicker: { color: colors.berry, fontFamily: fonts.bold, fontSize: 11, lineHeight: 15, letterSpacing: 1.6, marginBottom: 16 },
  profileCardShell: { borderRadius: radii.xl, ...shadow },
  profileCard: { minHeight: 124, borderRadius: radii.xl, backgroundColor: '#181719', paddingHorizontal: 24, paddingVertical: 22, flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  profileTint: { position: 'absolute', top: 0, right: 0, bottom: 0, left: '48%', backgroundColor: '#351620' },
  profileWaveBack: { position: 'absolute', width: 260, height: 116, borderRadius: 80, backgroundColor: '#8F1645', right: -56, bottom: -58, transform: [{ rotate: '-10deg' }] },
  profileWaveFront: { position: 'absolute', width: 244, height: 76, borderRadius: 60, backgroundColor: '#C5225D', opacity: 0.62, right: -72, bottom: -40, transform: [{ rotate: '-8deg' }] },
  avatar: { width: 60, height: 60, borderRadius: 30, backgroundColor: '#FF716A', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarTint: { position: 'absolute', width: 60, height: 60, borderRadius: 30, backgroundColor: '#D71962', right: -21, bottom: -17 },
  avatarText: { color: colors.white, fontFamily: fonts.bold, fontSize: 20 },
  profileCopy: { flex: 1, minWidth: 0, marginLeft: 16, paddingRight: 8 },
  name: { color: colors.white, fontFamily: fonts.bold, fontSize: 19, lineHeight: 23 },
  phone: { color: 'rgba(255,255,255,0.66)', fontFamily: fonts.regular, fontSize: 13, lineHeight: 17, marginTop: 3 },
  memberBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 7 },
  memberDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: '#FF5A93' },
  memberBadgeText: { color: '#FF84AC', fontFamily: fonts.semiBold, fontSize: 11 },
  profileArrowTarget: { width: 40, height: 48, alignItems: 'center', justifyContent: 'center' },
  profileArrow: { color: 'rgba(255,255,255,0.78)', fontFamily: fonts.regular, fontSize: 29, lineHeight: 30, marginTop: -2 },
  section: { marginTop: 28 },
  sectionTitle: { color: colors.ink, fontFamily: fonts.bold, fontSize: 13, lineHeight: 18, letterSpacing: 0.8, marginBottom: 14 },
  infoCard: { borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 18, ...shadow },
  infoRow: { minHeight: 70, flexDirection: 'row', alignItems: 'center' },
  infoBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  iconBox: { width: 34, height: 34, borderRadius: 10, backgroundColor: colors.berrySoft, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  infoCopy: { flex: 1, minWidth: 0, paddingVertical: 10 },
  infoLabel: { color: colors.muted, fontFamily: fonts.regular, fontSize: 11, lineHeight: 14 },
  infoValue: { color: colors.ink, fontFamily: fonts.semiBold, fontSize: 13, lineHeight: 17, marginTop: 3 },
  packageBadge: { minWidth: 52, height: 50, borderRadius: 14, backgroundColor: colors.berrySoft, alignItems: 'center', justifyContent: 'center', marginLeft: 10 },
  packageBadgeText: { color: colors.berry, fontFamily: fonts.bold, fontSize: 14, lineHeight: 17 },
  packageBadgeUnit: { color: colors.berry, fontFamily: fonts.medium, fontSize: 10, lineHeight: 13, marginTop: 1 },
  statusCard: { marginTop: 26, borderRadius: 22, borderWidth: 1, borderColor: '#F0DFE3', backgroundColor: '#FFF9FA', padding: 22, ...shadow },
  statusHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  statusEyebrow: { color: colors.berry, fontFamily: fonts.bold, fontSize: 11, lineHeight: 15, letterSpacing: 1.2 },
  statusPill: { minHeight: 34, borderRadius: radii.pill, backgroundColor: '#EAF7EE', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 7 },
  statusPillMuted: { backgroundColor: colors.surfaceWarm },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#159447' },
  statusDotMuted: { backgroundColor: colors.muted },
  statusPillText: { color: '#16813F', fontFamily: fonts.bold, fontSize: 10, lineHeight: 14, letterSpacing: 0.5 },
  statusPillTextMuted: { color: colors.muted },
  statusBody: { flexDirection: 'row', alignItems: 'flex-end', marginTop: 16 },
  statusCopy: { flex: 1, minWidth: 0, paddingRight: 16 },
  statusTitle: { color: colors.ink, fontFamily: fonts.bold, fontSize: 18, lineHeight: 23 },
  statusDescription: { color: colors.muted, fontFamily: fonts.regular, fontSize: 13, lineHeight: 19, marginTop: 7 },
  statusCheck: { width: 46, height: 46, borderRadius: 23, borderWidth: 1.5, borderColor: '#E95581', alignItems: 'center', justifyContent: 'center' },
  logoutSection: { marginTop: 18 },
  logoutCard: { minHeight: 86, borderRadius: 22, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', ...shadow },
  logoutIconBox: { width: 44, height: 44, borderRadius: 13, backgroundColor: colors.berrySoft, alignItems: 'center', justifyContent: 'center', marginRight: 14 },
  logoutCopy: { flex: 1, minWidth: 0 },
  logoutTitle: { color: colors.ink, fontFamily: fonts.bold, fontSize: 16, lineHeight: 21 },
  logoutSubtitle: { color: colors.muted, fontFamily: fonts.regular, fontSize: 12, lineHeight: 17, marginTop: 3 },
  logoutChevron: { color: colors.muted, fontFamily: fonts.regular, fontSize: 28, lineHeight: 30, marginLeft: 10, marginTop: -2 },
});
