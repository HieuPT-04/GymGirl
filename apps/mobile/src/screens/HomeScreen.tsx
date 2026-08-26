import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { BrandMark, FadeUp, PressScale, ProgressRing, SectionTitle } from '../components/Primitives';
import { ScheduleBooking } from '../data';
import { colors, fonts, radii, shadow } from '../theme';

export function HomeScreen({
  onBook,
  onOpenSchedule,
  onOpenNotifications,
  completedCount,
  reservedCount,
  nextBooking,
  customerName = 'Bạn',
  packageName,
  packageDescription,
  packageCode,
  totalSessions = 0,
  weeklyActivity,
}: {
  onBook: () => void;
  onOpenSchedule: () => void;
  onOpenNotifications: () => void;
  completedCount: number;
  reservedCount: number;
  nextBooking?: ScheduleBooking;
  customerName?: string;
  packageName?: string;
  packageDescription?: string;
  packageCode?: string;
  totalSessions?: number;
  weeklyActivity?: { label: string; status: 'complete' | 'next' | 'none' }[];
}) {
  const safeTotalSessions = Math.max(totalSessions ?? 0, 0);
  const hasPackage = safeTotalSessions > 0;
  const resolvedPackageName = hasPackage ? (packageName ?? 'Gói đang hoạt động') : 'Chưa có gói hoạt động';
  const resolvedPackageDescription = hasPackage ? (packageDescription ?? `Gói ${safeTotalSessions} buổi đang hoạt động`) : 'Liên hệ quầy để kích hoạt gói mới';
  const resolvedPackageCode = hasPackage ? (packageCode ?? '—') : '—';
  const progress = hasPackage ? Math.min(completedCount / safeTotalSessions, 1) : 0;
  const remainingSessions = Math.max(safeTotalSessions - completedCount, 0);
  const availableToBook = Math.max(safeTotalSessions - completedCount - reservedCount, 0);
  const canBook = hasPackage && availableToBook > 0;
  const activity = weeklyActivity ?? ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((label) => ({ label, status: 'none' as const }));
  const weeklyCompleted = activity.filter((day) => day.status === 'complete').length;
  const [greeting, setGreeting] = useState(() => getGreeting());

  useEffect(() => {
    const interval = setInterval(() => setGreeting(getGreeting()), 60_000);
    return () => clearInterval(interval);
  }, []);

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
    >
      <FadeUp style={styles.header}>
        <View style={styles.brandRow}>
          <BrandMark />
          <View style={styles.brandCopy}>
            <Text style={styles.eyebrow}>WOMEN GYM</Text>
            <Text numberOfLines={1} ellipsizeMode="tail" style={styles.greeting}>{greeting}, {customerName}</Text>
          </View>
        </View>
        <PressScale onPress={onOpenNotifications} containerStyle={styles.notificationContainer} style={styles.notification}>
            <View style={styles.notificationDot} />
            <View style={styles.notificationBell}>
              <View style={styles.bellDome} />
              <View style={styles.bellBase} />
            </View>
        </PressScale>
      </FadeUp>

      <FadeUp delay={80} style={styles.hero}>
        <View style={styles.heroGlowOne} />
        <View style={styles.heroGlowTwo} />
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>Mạnh hơn qua từng buổi tập.</Text>
          <Text style={styles.heroBody}>{hasPackage ? `Bạn đã hoàn thành ${completedCount}/${safeTotalSessions} buổi trong gói hiện tại.` : 'Bạn chưa có gói đang hoạt động để đăng ký lịch tập.'}</Text>
          <PressScale disabled={!canBook} onPress={onBook} style={[styles.heroButton, !canBook && styles.heroButtonDisabled]}>
            <Text style={styles.heroButtonText}>{!hasPackage ? 'Chờ kích hoạt gói' : canBook ? 'Đăng ký lịch tập' : 'Đã giữ đủ số buổi'}</Text>
            <Text style={styles.heroButtonArrow}>→</Text>
          </PressScale>
        </View>
        <View style={styles.ringWrap}>
          <ProgressRing progress={progress} size={88} strokeWidth={8} value={`${completedCount}/${safeTotalSessions}`} label="buổi tập" dark />
        </View>
      </FadeUp>

      <FadeUp delay={120} style={styles.packageCard}>
        <View style={styles.packageTop}>
          <View style={styles.packageCopy}>
            <Text style={styles.packageLabel}>GÓI HIỆN TẠI</Text>
            <Text numberOfLines={2} ellipsizeMode="tail" style={styles.packageName}>{resolvedPackageName.toUpperCase()}</Text>
            <Text numberOfLines={2} ellipsizeMode="tail" style={styles.packageDesc}>{hasPackage ? `${safeTotalSessions} buổi · ` : ''}{resolvedPackageDescription}</Text>
          </View>
          <Text style={styles.packageCode} numberOfLines={2}>
            {resolvedPackageCode}
          </Text>
        </View>
        <View style={styles.statsGrid}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{completedCount}/{safeTotalSessions}</Text>
            <Text style={styles.statLabel}>Đã tập</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{remainingSessions}</Text>
            <Text style={styles.statLabel}>Còn lại</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{reservedCount}</Text>
            <Text style={styles.statLabel}>Sắp tới</Text>
          </View>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{availableToBook}</Text>
            <Text style={styles.statLabel}>Có thể đặt</Text>
          </View>
        </View>
      </FadeUp>

      <FadeUp delay={135} style={styles.bookingGuide}>
        <View style={styles.bookingGuideIcon}><Text style={styles.bookingGuideIconText}>i</Text></View>
        <View style={styles.bookingGuideCopy}>
          <Text style={styles.bookingGuideTitle}>Bạn chỉ cần chọn ngày và khung giờ</Text>
          <Text style={styles.bookingGuideText}>PT được phòng gym phân riêng cho từng buổi, không cố định theo gói tập.</Text>
        </View>
      </FadeUp>

      <FadeUp delay={150} style={styles.section}>
        <SectionTitle title="Lịch sắp tới" action="Xem lịch" onAction={onOpenSchedule} />
        {nextBooking ? (
          <PressScale onPress={onOpenSchedule} style={styles.upcomingCard}>
            <View style={styles.dateBlock}>
              <Text style={styles.dateDay}>{nextBooking.date}</Text>
              <Text style={styles.dateMonth}>{nextBooking.month}</Text>
            </View>
            <View style={styles.upcomingDivider} />
            <View style={styles.upcomingInfo}>
              <Text numberOfLines={1} style={styles.upcomingTime}>{nextBooking.time}</Text>
              <Text numberOfLines={1} ellipsizeMode="tail" style={styles.upcomingMeta}>{nextBooking.day} · {nextBooking.room}</Text>
              <View style={styles.statusRow}>
                <View style={styles.statusDot} />
                <Text style={styles.statusText}>{nextBooking.status}</Text>
              </View>
            </View>
            <View style={styles.chevron}>
              <Text style={styles.chevronText}>›</Text>
            </View>
          </PressScale>
        ) : (
          <PressScale disabled={!canBook} onPress={onBook} style={styles.emptyUpcoming}>
            <Text style={styles.emptyUpcomingTitle}>Chưa có lịch sắp tới</Text>
            <Text style={styles.emptyUpcomingText}>{canBook ? 'Chọn khung giờ phù hợp để giữ chỗ tập tiếp theo.' : 'Hiện chưa có lượt đặt lịch khả dụng trong gói.'}</Text>
          </PressScale>
        )}
      </FadeUp>

      <FadeUp delay={220} style={styles.section}>
        <SectionTitle title="Nhịp tập tuần này" />
        <View style={styles.rhythmCard}>
          <View style={styles.rhythmTop}>
            <View>
              <Text style={styles.rhythmValue}>{weeklyCompleted} buổi</Text>
              <Text style={styles.rhythmCaption}>Đã hoàn thành trong tuần</Text>
            </View>
            <View style={styles.streakBadge}>
              <Text style={styles.streakText}>{reservedCount} lịch sắp tới</Text>
            </View>
          </View>
          <View style={styles.weekRow}>
            {activity.map((day) => {
              const complete = day.status === 'complete';
              const next = day.status === 'next';
              return (
                <View key={day.label} style={styles.dayItem}>
                  <View
                    style={[
                      styles.dayMark,
                      complete && styles.dayMarkComplete,
                      next && styles.dayMarkNext,
                    ]}
                  >
                    {complete ? <View style={styles.dayCheck} /> : null}
                  </View>
                  <Text style={[styles.dayLabel, next && styles.dayLabelNext]}>{day.label}</Text>
                </View>
              );
            })}
          </View>
        </View>
      </FadeUp>

      <FadeUp delay={280} style={styles.quoteBlock}>
        <View style={styles.quoteLine} />
        <Text style={styles.quote}>“Không cần hoàn hảo. Chỉ cần tiếp tục.”</Text>
      </FadeUp>
    </ScrollView>
  );
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 11) return 'Chào buổi sáng';
  if (hour < 13) return 'Chào buổi trưa';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 120,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
    width: '100%',
  },
  brandRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginRight: 12,
  },
  brandCopy: {
    flex: 1,
    minWidth: 0,
  },
  eyebrow: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.7,
    marginBottom: 2,
  },
  greeting: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 17,
    flexShrink: 1,
  },
  notificationContainer: {
    width: 42,
    height: 42,
    flexShrink: 0,
  },
  notification: {
    width: 42,
    height: 42,
    borderRadius: 15,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  notificationDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.coral,
    borderWidth: 1.5,
    borderColor: colors.surface,
    zIndex: 2,
  },
  notificationBell: {
    width: 18,
    height: 19,
    alignItems: 'center',
  },
  bellDome: {
    width: 13,
    height: 14,
    borderWidth: 2,
    borderColor: colors.ink,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    borderBottomWidth: 0,
  },
  bellBase: {
    width: 17,
    height: 2,
    borderRadius: 2,
    backgroundColor: colors.ink,
    marginTop: 1,
  },
  hero: {
    minHeight: 212,
    backgroundColor: colors.ink,
    borderRadius: radii.lg,
    padding: 20,
    overflow: 'hidden',
    marginBottom: 26,
    ...shadow,
  },
  heroGlowOne: {
    position: 'absolute',
    width: 166,
    height: 166,
    borderRadius: 83,
    backgroundColor: colors.berryDeep,
    right: -60,
    top: -58,
    opacity: 0.78,
  },
  heroGlowTwo: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    backgroundColor: colors.coral,
    right: -38,
    bottom: -48,
    opacity: 0.26,
  },
  heroCopy: {
    width: '64%',
    zIndex: 2,
  },
  heroTitle: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 27,
    lineHeight: 30,
    letterSpacing: -1,
  },
  heroBody: {
    color: 'rgba(255,255,255,0.66)',
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 8,
  },
  heroButton: {
    marginTop: 18,
    alignSelf: 'flex-start',
    height: 42,
    paddingHorizontal: 15,
    borderRadius: 14,
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroButtonDisabled: {
    opacity: 0.55,
  },
  heroButtonText: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  heroButtonArrow: {
    color: colors.berry,
    fontFamily: fonts.medium,
    fontSize: 20,
    marginTop: -2,
  },
  ringWrap: {
    position: 'absolute',
    right: 18,
    top: 72,
  },
  section: {
    marginBottom: 24,
  },
  packageCard: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    marginBottom: 24,
  },
  bookingGuide: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 15,
    marginTop: 12,
    marginBottom: 24,
    backgroundColor: colors.berrySoft,
  },
  bookingGuideIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.berry,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
    marginTop: 1,
  },
  bookingGuideIconText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 12,
  },
  bookingGuideCopy: {
    flex: 1,
  },
  bookingGuideTitle: {
    color: colors.berryDeep,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  bookingGuideText: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  packageTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  packageCopy: {
    flex: 1,
    minWidth: 0,
  },
  packageLabel: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.2,
  },
  packageName: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 25,
    marginTop: 5,
    flexShrink: 1,
  },
  packageDesc: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 3,
  },
  packageCode: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 9,
    lineHeight: 12,
    textAlign: 'right',
    flexShrink: 1,
    maxWidth: 74,
  },
  statsGrid: {
    flexDirection: 'row',
    marginTop: 16,
    gap: 8,
  },
  statItem: {
    flex: 1,
    borderRadius: 14,
    backgroundColor: colors.surfaceWarm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  statValue: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 17,
  },
  statLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 9,
    marginTop: 3,
  },
  upcomingCard: {
    minHeight: 116,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 18,
  },
  emptyUpcoming: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
  },
  emptyUpcomingTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  emptyUpcomingText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
  },
  dateBlock: {
    width: 64,
    alignItems: 'center',
  },
  dateDay: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 30,
    lineHeight: 32,
  },
  dateMonth: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  upcomingDivider: {
    width: 1,
    height: 62,
    backgroundColor: colors.line,
    marginHorizontal: 14,
  },
  upcomingInfo: {
    flex: 1,
    minWidth: 0,
    justifyContent: 'center',
  },
  upcomingTime: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 17,
  },
  upcomingMeta: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  statusText: {
    color: colors.success,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  chevron: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  chevronText: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 25,
    lineHeight: 26,
  },
  rhythmCard: {
    backgroundColor: colors.berrySoft,
    borderRadius: radii.lg,
    padding: 20,
  },
  rhythmTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 22,
  },
  rhythmValue: {
    color: colors.berryDeep,
    fontFamily: fonts.bold,
    fontSize: 24,
  },
  rhythmCaption: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 2,
  },
  streakBadge: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  streakText: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayItem: {
    flex: 1,
    alignItems: 'center',
    gap: 7,
  },
  dayMark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(110,18,53,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayMarkComplete: {
    borderColor: colors.berry,
    backgroundColor: colors.berry,
  },
  dayMarkNext: {
    borderColor: colors.coral,
    borderStyle: 'dashed',
  },
  dayCheck: {
    width: 8,
    height: 4,
    borderLeftWidth: 1.5,
    borderBottomWidth: 1.5,
    borderColor: colors.white,
    transform: [{ rotate: '-45deg' }, { translateY: -1 }],
  },
  dayLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  dayLabelNext: {
    color: colors.coral,
  },
  quoteBlock: {
    paddingHorizontal: 8,
    paddingTop: 4,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  quoteLine: {
    width: 3,
    height: 48,
    borderRadius: 2,
    backgroundColor: colors.coral,
  },
  quote: {
    flex: 1,
    color: colors.inkSoft,
    fontFamily: fonts.medium,
    fontSize: 17,
    lineHeight: 24,
  },
});
