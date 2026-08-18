import { StyleSheet, Text, View } from 'react-native';
import { BrandMark, FadeUp, PressScale } from '../components/Primitives';
import { colors, fonts, radii, shadow } from '../theme';

export function RoleSelectScreen({ onSelect }: { onSelect: (role: 'customer' | 'pt') => void }) {
  return (
    <View style={styles.screen}>
      <FadeUp style={styles.hero}>
        <View style={styles.heroGlowOne} />
        <View style={styles.heroGlowTwo} />
        <View style={styles.heroTop}><BrandMark inverted /><Text style={styles.heroTopText}>WOMEN GYM</Text></View>
        <Text style={styles.kicker}>MOBILE EXPERIENCE</Text>
        <Text style={styles.title}>Chọn cách bạn muốn vào Women Gym.</Text>
        <Text style={styles.subtitle}>Quản lý hành trình tập luyện, lịch tập và kết quả cơ thể trên cùng một hệ thống.</Text>
      </FadeUp>

      <FadeUp delay={100} style={styles.options}>
        <Text style={styles.optionsLabel}>CHỌN VAI TRÒ</Text>
        <PressScale onPress={() => onSelect('customer')} style={[styles.optionCard, styles.customerCard]}>
          <View style={[styles.optionMark, styles.customerMark]}>
            <Text style={styles.optionMarkText}>K</Text>
          </View>
          <View style={styles.optionCopy}>
            <Text style={[styles.optionTitle, styles.customerTitle]}>Khách hàng</Text>
            <Text style={[styles.optionText, styles.customerText]}>Đặt lịch, theo dõi gói tập và xem thay đổi cơ thể.</Text>
          </View>
          <View style={styles.customerArrow}><Text style={styles.customerArrowText}>→</Text></View>
        </PressScale>

        <PressScale onPress={() => onSelect('pt')} style={[styles.optionCard, styles.ptCard]}>
          <View style={[styles.optionMark, styles.ptMark]}>
            <Text style={styles.optionMarkText}>PT</Text>
          </View>
          <View style={styles.optionCopy}>
            <Text style={styles.optionTitle}>PT</Text>
            <Text style={styles.optionText}>Quản lý ca tập, check-in khách và đo kết quả cuối gói.</Text>
          </View>
          <View style={styles.ptArrow}><Text style={styles.ptArrowText}>→</Text></View>
        </PressScale>
        <Text style={styles.caption}>Khách hàng và PT dùng ứng dụng này. Quản trị viên vận hành trên Admin Web; cả hai cùng dùng dữ liệu Backend.</Text>
      </FadeUp>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 22,
  },
  hero: {
    minHeight: 246,
    borderRadius: 28,
    backgroundColor: colors.ink,
    padding: 21,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  heroGlowOne: {
    position: 'absolute',
    width: 164,
    height: 164,
    borderRadius: 82,
    backgroundColor: colors.berry,
    opacity: 0.58,
    top: -90,
    right: -50,
  },
  heroGlowTwo: {
    position: 'absolute',
    width: 96,
    height: 96,
    borderRadius: 48,
    backgroundColor: colors.coral,
    opacity: 0.36,
    right: 26,
    bottom: -54,
  },
  heroTop: {
    position: 'absolute',
    top: 19,
    left: 19,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  heroTopText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    letterSpacing: 1.4,
  },
  kicker: {
    color: colors.coral,
    fontFamily: fonts.bold,
    fontSize: 11,
    letterSpacing: 1.8,
    marginBottom: 7,
  },
  title: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 27,
    lineHeight: 32,
    letterSpacing: -0.55,
    maxWidth: 310,
  },
  subtitle: {
    color: 'rgba(255,255,255,0.65)',
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 9,
  },
  options: {
    gap: 12,
    paddingTop: 22,
  },
  optionsLabel: {
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.3,
    marginBottom: 2,
  },
  optionCard: {
    minHeight: 92,
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  customerCard: {
    backgroundColor: colors.berry,
    borderColor: colors.berry,
    ...shadow,
  },
  ptCard: {
    backgroundColor: colors.surface,
  },
  optionMark: {
    width: 50,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerMark: { backgroundColor: 'rgba(255,255,255,0.18)' },
  ptMark: {
    backgroundColor: colors.coralSoft,
  },
  optionMarkText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  optionCopy: {
    flex: 1,
    paddingHorizontal: 13,
  },
  optionTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 18,
  },
  customerTitle: { color: colors.white },
  optionText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 4,
  },
  customerText: { color: 'rgba(255,255,255,0.72)' },
  customerArrow: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customerArrowText: {
    color: colors.berry,
    fontFamily: fonts.medium,
    fontSize: 17,
  },
  ptArrow: {
    width: 38,
    height: 38,
    borderRadius: 13,
    backgroundColor: colors.surfaceWarm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ptArrowText: {
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 17,
  },
  caption: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    lineHeight: 15,
    textAlign: 'center',
    marginTop: 8,
  },
});
