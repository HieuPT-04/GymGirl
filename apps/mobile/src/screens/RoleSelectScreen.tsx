import { ImageBackground, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fonts } from '../theme';

const roleBackground = require('../../assets/images/role-select-background.png');

const palette = {
  rose: '#D94A70',
  roseDeep: '#D83F68',
  gold: '#D8B26E',
  ink: '#202020',
  muted: '#686264',
  white: '#FFFFFF',
};

function CustomerIcon() {
  return (
    <Svg width={38} height={38} viewBox="0 0 38 38" accessibilityLabel="Khách hàng">
      <Circle cx="19" cy="11" r="6.5" fill="none" stroke={palette.white} strokeWidth="2.4" />
      <Path
        d="M8 32c0-6.2 4.3-10.2 11-10.2S30 25.8 30 32"
        fill="none"
        stroke={palette.white}
        strokeLinecap="round"
        strokeWidth="2.4"
      />
    </Svg>
  );
}

function CustomerCardBackground() {
  return <View pointerEvents="none" style={styles.customerCardBackground} />;
}

export function RoleSelectScreen({ onSelect }: { onSelect: (role: 'customer' | 'pt') => void }) {
  return (
    <ImageBackground source={roleBackground} resizeMode="cover" style={styles.background} imageStyle={styles.backgroundImage}>
      <View style={styles.screen}>
        <View style={styles.options}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tiếp tục với vai trò Khách hàng"
            onPress={() => onSelect('customer')}
            style={({ pressed }) => [styles.optionCard, styles.customerCard, pressed && styles.cardPressed]}
          >
            <CustomerCardBackground />
            <View style={[styles.optionMark, styles.customerMark]}>
              <CustomerIcon />
            </View>
            <View style={styles.optionCopy}>
              <Text numberOfLines={1} style={[styles.optionTitle, styles.customerTitle]}>Khách hàng</Text>
              <Text style={styles.optionText}>Đặt lịch, theo dõi gói tập{`\n`}và xem thay đổi cơ thể.</Text>
            </View>
            <View style={styles.customerArrow}>
              <Text style={styles.customerArrowText}>→</Text>
            </View>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tiếp tục với vai trò PT"
            onPress={() => onSelect('pt')}
            style={({ pressed }) => [styles.optionCard, styles.ptCard, pressed && styles.cardPressed]}
          >
            <View style={[styles.optionMark, styles.ptMark]}>
              <Text style={styles.ptMarkText}>PT</Text>
            </View>
            <View style={styles.optionCopy}>
              <Text numberOfLines={1} style={styles.optionTitle}>PT</Text>
              <Text style={styles.optionText}>Quản lý ca tập, check-in khách{`\n`}và đo kết quả cuối gói.</Text>
            </View>
            <View style={styles.ptArrow}>
              <Text style={styles.ptArrowText}>→</Text>
            </View>
          </Pressable>
        </View>
      </View>
    </ImageBackground>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
    backgroundColor: '#FFF9F5',
  },
  backgroundImage: {
    width: '100%',
    height: '100%',
  },
  screen: {
    flex: 1,
  },
  options: {
    position: 'absolute',
    top: '46.5%',
    left: 24,
    right: 24,
    gap: 18,
  },
  optionCard: {
    width: '100%',
    height: 140,
    paddingHorizontal: 14,
    paddingVertical: 18,
    borderRadius: 26,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  cardPressed: {
    opacity: 0.86,
  },
  customerCard: {
    backgroundColor: '#F9DCE3',
    borderColor: 'rgba(217,74,112,0.13)',
    shadowColor: '#C85A78',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.11,
    shadowRadius: 18,
    elevation: 3,
  },
  customerCardBackground: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    overflow: 'hidden',
    borderRadius: 25,
    backgroundColor: '#F9DCE3',
  },
  ptCard: {
    borderColor: 'rgba(216,178,110,0.38)',
    backgroundColor: '#FFFCF9',
    shadowColor: '#9A7650',
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 2,
  },
  optionMark: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  customerMark: {
    backgroundColor: 'rgba(217,74,112,0.18)',
  },
  ptMark: {
    backgroundColor: '#FBF1E8',
  },
  ptMarkText: {
    color: palette.rose,
    fontFamily: fonts.bold,
    fontSize: 19,
    letterSpacing: -0.4,
  },
  optionCopy: {
    minWidth: 0,
    flex: 1,
    paddingHorizontal: 8,
  },
  optionTitle: {
    color: palette.ink,
    fontFamily: fonts.bold,
    fontSize: 20,
    lineHeight: 25,
    letterSpacing: -0.35,
  },
  customerTitle: {
    color: palette.roseDeep,
  },
  optionText: {
    marginTop: 7,
    color: palette.muted,
    fontFamily: fonts.regular,
    fontSize: 11.5,
    lineHeight: 18,
  },
  customerArrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    backgroundColor: palette.white,
    shadowColor: '#B65B73',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.09,
    shadowRadius: 9,
    elevation: 2,
  },
  customerArrowText: {
    marginTop: -2,
    color: palette.rose,
    fontFamily: fonts.medium,
    fontSize: 25,
  },
  ptArrow: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: palette.gold,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    backgroundColor: 'rgba(255,255,255,0.72)',
  },
  ptArrowText: {
    marginTop: -2,
    color: palette.gold,
    fontFamily: fonts.medium,
    fontSize: 25,
  },
});
