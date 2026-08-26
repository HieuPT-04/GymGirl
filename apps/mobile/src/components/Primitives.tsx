import { PropsWithChildren, useEffect, useRef } from 'react';
import {
  Animated,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  View,
  ViewStyle,
} from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, fonts, radii } from '../theme';

export function FadeUp({
  children,
  delay = 0,
  style,
}: PropsWithChildren<{ delay?: number; style?: StyleProp<ViewStyle> }>) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 440,
        delay,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        delay,
        damping: 16,
        stiffness: 120,
        mass: 0.8,
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

export function PressScale({
  children,
  onPress,
  disabled = false,
  style,
  containerStyle,
}: PropsWithChildren<{
  onPress: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  containerStyle?: StyleProp<ViewStyle>;
}>) {
  const scale = useRef(new Animated.Value(1)).current;

  const animate = (value: number) => {
    Animated.spring(scale, {
      toValue: value,
      damping: 14,
      stiffness: 260,
      mass: 0.5,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      onPressIn={() => animate(0.97)}
      onPressOut={() => animate(1)}
      style={containerStyle}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>{children}</Animated.View>
    </Pressable>
  );
}

export function BrandMark({ inverted = false }: { inverted?: boolean }) {
  const active = inverted ? colors.white : colors.berry;
  const base = inverted ? 'rgba(255,255,255,0.18)' : colors.berrySoft;

  return (
    <View style={[styles.brandMark, { backgroundColor: base }]}>
      <View style={[styles.brandPetalLeft, { backgroundColor: active }]} />
      <View style={[styles.brandPetalRight, { backgroundColor: active }]} />
      <View style={[styles.brandCore, { backgroundColor: inverted ? colors.coral : colors.berryDeep }]} />
    </View>
  );
}

export function SectionTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionTitleRow}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action && onAction ? (
        <Pressable onPress={onAction} hitSlop={10}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function ProgressRing({
  progress,
  size = 104,
  strokeWidth = 9,
  value,
  label,
  dark = false,
}: {
  progress: number;
  size?: number;
  strokeWidth?: number;
  value: string;
  label: string;
  dark?: boolean;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progress);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={dark ? 'rgba(255,255,255,0.14)' : colors.line}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={dark ? colors.coral : colors.berry}
          strokeWidth={strokeWidth}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <Text style={[styles.ringValue, dark && styles.ringValueDark]}>{value}</Text>
      <Text style={[styles.ringLabel, dark && styles.ringLabelDark]}>{label}</Text>
    </View>
  );
}

export function SegmentedControl({
  options,
  value,
  onChange,
  displayLabels,
  variant = 'default',
}: {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  displayLabels?: Record<string, string>;
  variant?: 'default' | 'underline';
}) {
  return (
    <View style={[styles.segmented, variant === 'underline' && styles.segmentedUnderline]}>
      {options.map((option) => {
        const active = value === option;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            onPress={() => onChange(option)}
            style={[styles.segment, variant === 'underline' && styles.segmentUnderline, active && (variant === 'underline' ? styles.segmentUnderlineActive : styles.segmentActive)]}
          >
            <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.86} style={[styles.segmentText, variant === 'underline' && styles.segmentUnderlineText, active && (variant === 'underline' ? styles.segmentUnderlineTextActive : styles.segmentTextActive)]}>{displayLabels?.[option] ?? option}</Text>
            {variant === 'underline' && active ? <View style={styles.segmentIndicator} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export function NavGlyph({ type, active }: { type: 'home' | 'book' | 'calendar' | 'progress' | 'chat'; active: boolean }) {
  const color = active ? colors.berry : colors.muted;

  if (type === 'home') {
    return (
      <View style={styles.glyphBox}>
        <View style={[styles.homeRoof, { borderBottomColor: color }]} />
        <View style={[styles.homeBody, { borderColor: color }]} />
      </View>
    );
  }

  if (type === 'book') {
    return (
      <View style={styles.glyphBox}>
        <View style={[styles.bookRing, { borderColor: color }]} />
        <View style={[styles.bookPlusH, { backgroundColor: color }]} />
        <View style={[styles.bookPlusV, { backgroundColor: color }]} />
      </View>
    );
  }

  if (type === 'calendar') {
    return (
      <View style={styles.glyphBox}>
        <View style={[styles.calendarBody, { borderColor: color }]}>
          <View style={[styles.calendarLine, { backgroundColor: color }]} />
          <View style={styles.calendarDots}>
            <View style={[styles.calendarDot, { backgroundColor: color }]} />
            <View style={[styles.calendarDot, { backgroundColor: color }]} />
          </View>
        </View>
      </View>
    );
  }

  if (type === 'chat') {
    return (
      <View style={styles.glyphBox}>
        <View style={[styles.chatBubble, { borderColor: color }]} />
        <View style={[styles.chatTail, { borderTopColor: color }]} />
      </View>
    );
  }

  return (
    <View style={styles.glyphBox}>
      <View style={[styles.chartBar, styles.chartBarOne, { backgroundColor: color }]} />
      <View style={[styles.chartBar, styles.chartBarTwo, { backgroundColor: color }]} />
      <View style={[styles.chartBar, styles.chartBarThree, { backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandPetalLeft: {
    position: 'absolute',
    width: 10,
    height: 23,
    borderTopLeftRadius: 10,
    borderBottomRightRadius: 10,
    transform: [{ rotate: '-26deg' }, { translateX: -5 }],
  },
  brandPetalRight: {
    position: 'absolute',
    width: 10,
    height: 23,
    borderTopRightRadius: 10,
    borderBottomLeftRadius: 10,
    transform: [{ rotate: '26deg' }, { translateX: 5 }],
  },
  brandCore: {
    position: 'absolute',
    bottom: 9,
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  sectionTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 19,
    letterSpacing: -0.25,
  },
  sectionAction: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  ringValue: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 22,
    letterSpacing: -0.6,
  },
  ringValueDark: {
    color: colors.white,
  },
  ringLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
    marginTop: -2,
  },
  ringLabelDark: {
    color: 'rgba(255,255,255,0.62)',
  },
  segmented: {
    flexDirection: 'row',
    padding: 4,
    backgroundColor: colors.surfaceWarm,
    borderRadius: radii.md,
  },
  segmentedUnderline: {
    padding: 3,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
  },
  segment: {
    flex: 1,
    minHeight: 42,
    paddingVertical: 9,
    alignItems: 'center',
    borderRadius: 14,
  },
  segmentUnderline: {
    minHeight: 38,
    paddingVertical: 8,
    borderRadius: radii.md,
    justifyContent: 'center',
  },
  segmentUnderlineActive: {
    backgroundColor: 'transparent',
  },
  segmentActive: {
    backgroundColor: colors.surface,
  },
  segmentText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  segmentUnderlineText: {
    fontSize: 11,
    color: colors.muted,
  },
  segmentUnderlineTextActive: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
  },
  segmentIndicator: {
    position: 'absolute',
    bottom: 1,
    width: 22,
    height: 2,
    borderRadius: 2,
    backgroundColor: colors.berry,
  },
  segmentTextActive: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
  },
  glyphBox: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeRoof: {
    position: 'absolute',
    top: 2,
    width: 0,
    height: 0,
    borderLeftWidth: 9,
    borderRightWidth: 9,
    borderBottomWidth: 10,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  homeBody: {
    position: 'absolute',
    bottom: 2,
    width: 15,
    height: 13,
    borderWidth: 2,
    borderTopWidth: 0,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
  },
  bookRing: {
    width: 17,
    height: 17,
    borderWidth: 2,
    borderRadius: 9,
  },
  bookPlusH: {
    position: 'absolute',
    width: 8,
    height: 2,
    borderRadius: 1,
  },
  bookPlusV: {
    position: 'absolute',
    width: 2,
    height: 8,
    borderRadius: 1,
  },
  calendarBody: {
    width: 19,
    height: 18,
    borderWidth: 2,
    borderRadius: 5,
    paddingTop: 5,
    alignItems: 'center',
  },
  calendarLine: {
    position: 'absolute',
    top: 4,
    left: 1,
    right: 1,
    height: 1.5,
  },
  calendarDots: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 3,
  },
  calendarDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
  },
  chatBubble: {
    width: 19,
    height: 15,
    borderWidth: 2,
    borderRadius: 6,
  },
  chatTail: {
    position: 'absolute',
    left: 7,
    bottom: 2,
    width: 0,
    height: 0,
    borderLeftWidth: 4,
    borderRightWidth: 1,
    borderTopWidth: 5,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
  },
  chartBar: {
    position: 'absolute',
    bottom: 3,
    width: 4,
    borderRadius: 2,
  },
  chartBarOne: {
    left: 3,
    height: 8,
  },
  chartBarTwo: {
    left: 10,
    height: 17,
  },
  chartBarThree: {
    right: 3,
    height: 12,
  },
});
