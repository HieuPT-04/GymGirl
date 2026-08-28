import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { FadeUp, PressScale } from '../components/Primitives';
import { TrainingSlot, weekDays } from '../data';
import { colors, fonts, radii } from '../theme';

const filters = ['Tất cả', 'Còn nhiều chỗ', 'Sáng sớm', 'Buổi tối'];

export function BookingScreen({
  week,
  onWeekChange,
  selectedDay,
  onDayChange,
  selectedSlot,
  onSlotChange,
  onContinue,
  availableToBook,
  slots,
  capacity = 1,
  intent = 'book',
  currentSlotId,
  days = weekDays,
}: {
  week: string;
  onWeekChange: (week: string) => void;
  selectedDay: string;
  onDayChange: (day: string) => void;
  selectedSlot: TrainingSlot | null;
  onSlotChange: (slot: TrainingSlot | null) => void;
  onContinue: () => void;
  availableToBook: number;
  slots: TrainingSlot[];
  capacity?: number;
  intent?: 'book' | 'reschedule';
  currentSlotId?: string;
  days?: typeof weekDays;
}) {
  const [filter, setFilter] = useState(filters[0]);
  const selectedDayMeta = days.find((day) => day.id === selectedDay) ?? days[0];
  const weekRangeLabel = days.length
    ? `${days[0].fullDate.slice(0, 5)} — ${days.at(-1)?.fullDate.slice(0, 5)}`
    : '';

  const visibleSlots = useMemo(() => {
    const daySlots = slots.filter((slot) => !slot.fullDate || slot.fullDate === selectedDayMeta.fullDate);
    if (filter === 'Còn nhiều chỗ') {
      return daySlots.filter((slot) => slot.available / slot.total >= 0.75);
    }

    if (filter === 'Sáng sớm') {
      return daySlots.filter((slot) => Number(slot.time.slice(0, 2)) < 9);
    }

    if (filter === 'Buổi tối') {
      return daySlots.filter((slot) => Number(slot.time.slice(0, 2)) >= 17);
    }

    return daySlots;
  }, [filter, selectedDayMeta.fullDate, slots]);

  const selectedDayBookedSlot = slots.find((slot) =>
    slot.fullDate === selectedDayMeta.fullDate && Boolean(slot.bookingStatus)
  );
  const bookedDates = useMemo(
    () => new Set(slots.filter((slot) => slot.bookingStatus).map((slot) => slot.fullDate)),
    [slots],
  );
  const openSlots = visibleSlots.filter((slot) =>
    ['available', 'busy'].includes(slot.status)
    && slot.id !== currentSlotId
    && (!selectedDayBookedSlot || slot.id === selectedDayBookedSlot.id)
  ).length;

  return (
    <View style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <FadeUp>
          <Text style={styles.kicker}>{intent === 'reschedule' ? 'ĐỔI LỊCH TẬP' : 'ĐẶT LỊCH TẬP'}</Text>
          <Text style={styles.title}>{intent === 'reschedule' ? 'Chọn khung giờ mới.' : 'Chọn một giờ dành cho bạn.'}</Text>
          <Text style={styles.subtitle}>{intent === 'reschedule' ? 'Lịch cũ chỉ được thay thế sau khi khung giờ mới được hệ thống xác nhận.' : `Bạn chỉ chọn ngày và giờ. PT sẽ được phân cho từng buổi sau khi đăng ký. Còn ${availableToBook} lượt có thể đặt.`}</Text>
        </FadeUp>

        <FadeUp delay={70} style={styles.weekOnlyCard}>
          <Text style={styles.weekOnlyLabel}>Chỉ nhận đăng ký</Text>
          <Text style={styles.weekOnlyValue}>Tuần sau</Text>
        </FadeUp>

        <FadeUp delay={95} style={styles.bookingNotice}>
          <View style={styles.bookingNoticeDot} />
          <Text style={styles.bookingNoticeText}>
            Đăng ký chính: phòng gym đảm bảo điều phối PT cho khung giờ bạn chọn.
          </Text>
        </FadeUp>

        <FadeUp delay={130}>
          <View style={styles.monthRow}>
            <Text style={styles.monthText}>{weekRangeLabel}</Text>
            <Text style={styles.timezone}>GMT+7</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.daysRow}
          >
            {days.map((day) => {
              const active = selectedDay === day.id;
              const booked = bookedDates.has(day.fullDate);
              return (
                <PressScale
                  key={day.id}
                  onPress={() => onDayChange(day.id)}
                  style={[styles.dayCard, active && styles.dayCardActive]}
                >
                  <Text style={[styles.dayLabel, active && styles.dayLabelActive]}>{day.label}</Text>
                  <Text style={[styles.dayDate, active && styles.dayDateActive]}>{day.date}</Text>
                  {booked ? <View style={[styles.dayBookedBadge, active && styles.dayBookedBadgeActive]}><Text style={[styles.dayBookedText, active && styles.dayBookedTextActive]}>✓</Text></View> : null}
                  {active ? <View style={styles.dayActiveDot} /> : null}
                </PressScale>
              );
            })}
          </ScrollView>
        </FadeUp>

        <FadeUp delay={190} style={styles.slotsSection}>
          <View style={styles.slotHeader}>
            <View>
              <Text style={styles.slotTitle}>{selectedDayMeta.fullLabel}, {selectedDayMeta.fullDate}</Text>
              <Text style={styles.slotHint}>
                {openSlots}/{visibleSlots.length} khung giờ còn nhận khách
              </Text>
            </View>
            <Text style={styles.slotCount}>Tối đa {capacity} khách/PT</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {filters.map((item) => {
              const active = filter === item;
              return (
                <PressScale
                  key={item}
                  onPress={() => setFilter(item)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>{item}</Text>
                </PressScale>
              );
            })}
          </ScrollView>
          {visibleSlots.map((slot) => {
            const active = selectedSlot?.id === slot.id;
            const isCurrentSlot = slot.id === currentSlotId;
            const isBookedSlot = Boolean(slot.bookingStatus);
            const disabledByDailyLimit = Boolean(selectedDayBookedSlot && slot.id !== selectedDayBookedSlot.id && intent !== 'reschedule');
            const disabled = ['full', 'unavailable'].includes(slot.status) || isCurrentSlot || isBookedSlot || disabledByDailyLimit;
            const percentage = (slot.total - slot.available) / slot.total;
            return (
              <PressScale
                key={slot.id}
                disabled={disabled}
                onPress={() => onSlotChange(active ? null : slot)}
                style={[
                  styles.slotCard,
                  active && styles.slotCardActive,
                  disabled && styles.slotCardDisabled,
                  isBookedSlot && styles.slotCardBooked,
                ]}
              >
                <View style={styles.timeBlock}>
                  <Text style={[styles.slotTime, disabled && styles.slotTextDisabled]}>{slot.time}</Text>
                  <Text style={[styles.slotEnd, disabled && styles.slotTextDisabled]}>đến {slot.endTime}</Text>
                </View>
                <View style={styles.slotInfo}>
                  <Text style={[styles.slotNote, isBookedSlot && styles.slotBookedText, disabled && !isBookedSlot && styles.slotTextDisabled]}>
                    {isCurrentSlot
                      ? 'Lịch hiện tại'
                      : isBookedSlot
                        ? 'Đã đăng ký ca này'
                        : disabledByDailyLimit
                          ? 'Mỗi ngày chỉ được đăng ký 1 ca'
                          : slot.note}
                  </Text>
                  <View style={styles.capacityRow}>
                    <View style={styles.capacityTrack}>
                      <View
                        style={[
                          styles.capacityFill,
                          {
                            width: `${percentage * 100}%`,
                            backgroundColor: slot.status === 'busy' ? colors.coral : colors.berry,
                          },
                          disabled && styles.capacityFull,
                        ]}
                      />
                    </View>
                    <Text style={[styles.capacityText, isBookedSlot && styles.slotBookedText, disabled && !isBookedSlot && styles.slotTextDisabled]}>
                      {isBookedSlot ? 'Đã chọn' : isCurrentSlot ? 'Đang giữ' : disabledByDailyLimit ? 'Đã có ca' : slot.status === 'unavailable' ? slot.note : slot.status === 'full' ? 'Hết chỗ' : `Còn ${slot.available} chỗ`}
                    </Text>
                  </View>
                </View>
                <View style={[styles.radio, active && styles.radioActive, isBookedSlot && styles.radioBooked]}>
                  {isBookedSlot ? <Text style={styles.radioBookedText}>✓</Text> : active ? <View style={styles.radioCore} /> : null}
                </View>
              </PressScale>
            );
          })}
          {visibleSlots.length === 0 ? (
            <View style={styles.emptySlots}>
              <Text style={styles.emptyTitle}>Chưa có ca phù hợp</Text>
              <Text style={styles.emptyText}>Đổi bộ lọc hoặc chọn ngày khác để tìm khung giờ còn chỗ.</Text>
            </View>
          ) : null}
        </FadeUp>
      </ScrollView>

      <FadeUp style={styles.bottomAction}>
        <View style={styles.bottomCopy}>
          <Text style={styles.bottomLabel}>{selectedSlot ? (intent === 'reschedule' ? 'Giờ mới' : 'Đã chọn') : 'Chưa chọn giờ'}</Text>
          <Text style={styles.bottomValue}>
            {selectedSlot ? `${selectedSlot.time} · ${selectedDayMeta.fullLabel}, ${selectedDayMeta.date}` : 'Chọn một ca còn chỗ để tiếp tục'}
          </Text>
        </View>
        <PressScale
          disabled={!selectedSlot || availableToBook <= 0}
          onPress={onContinue}
          style={[styles.continueButton, (!selectedSlot || availableToBook <= 0) && styles.continueButtonDisabled]}
        >
          <Text style={[styles.continueText, (!selectedSlot || availableToBook <= 0) && styles.continueTextDisabled]}>{intent === 'reschedule' ? 'Đổi lịch' : availableToBook <= 0 ? 'Đủ lượt' : 'Tiếp tục'}</Text>
          <Text style={[styles.continueArrow, (!selectedSlot || availableToBook <= 0) && styles.continueTextDisabled]}>→</Text>
        </PressScale>
      </FadeUp>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 180,
  },
  kicker: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.8,
    marginBottom: 10,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 29,
    lineHeight: 35,
    letterSpacing: -0.45,
    maxWidth: 330,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
    maxWidth: 320,
  },
  weekOnlyCard: {
    marginTop: 28,
    minHeight: 58,
    borderRadius: 18,
    backgroundColor: colors.berrySoft,
    paddingHorizontal: 18,
    paddingVertical: 12,
    justifyContent: 'center',
  },
  weekOnlyLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  weekOnlyValue: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 16,
    marginTop: 2,
  },
  bookingNotice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    borderRadius: 16,
    backgroundColor: colors.surfaceWarm,
    padding: 13,
    marginTop: 12,
  },
  bookingNoticeDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.berry,
    marginTop: 5,
  },
  bookingNoticeText: {
    flex: 1,
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 24,
    marginBottom: 14,
  },
  monthText: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  timezone: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  daysRow: {
    gap: 9,
    paddingRight: 20,
  },
  dayCard: {
    width: 54,
    height: 76,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCardActive: {
    backgroundColor: colors.berry,
    borderColor: colors.berry,
  },
  dayBookedBadge: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: colors.berrySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBookedBadgeActive: {
    backgroundColor: colors.white,
  },
  dayBookedText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 9,
    lineHeight: 11,
  },
  dayBookedTextActive: {
    color: colors.berry,
  },
  dayLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  dayLabelActive: {
    color: 'rgba(255,255,255,0.7)',
  },
  dayDate: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 20,
    marginTop: 3,
  },
  dayDateActive: {
    color: colors.white,
  },
  dayActiveDot: {
    position: 'absolute',
    bottom: 7,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.coralSoft,
  },
  slotsSection: {
    marginTop: 28,
  },
  slotHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
    gap: 12,
  },
  slotTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 18,
  },
  slotHint: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
  },
  slotCount: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
    textAlign: 'right',
    maxWidth: 92,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 13,
  },
  filterChip: {
    height: 34,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    borderColor: colors.berry,
    backgroundColor: colors.berrySoft,
  },
  filterText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  filterTextActive: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
  },
  slotCard: {
    minHeight: 96,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  slotCardActive: {
    borderColor: colors.berry,
    backgroundColor: '#FFF8FA',
  },
  slotCardBooked: {
    borderColor: colors.berry,
    backgroundColor: colors.berrySoft,
  },
  slotCardDisabled: {
    opacity: 0.55,
    backgroundColor: colors.surfaceWarm,
  },
  timeBlock: {
    width: 66,
  },
  slotTime: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 19,
  },
  slotEnd: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 2,
  },
  slotInfo: {
    flex: 1,
    paddingHorizontal: 12,
  },
  slotNote: {
    color: colors.inkSoft,
    fontFamily: fonts.medium,
    fontSize: 13,
    marginBottom: 10,
  },
  capacityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  capacityTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    overflow: 'hidden',
  },
  capacityFill: {
    height: 4,
    borderRadius: 2,
  },
  capacityFull: {
    backgroundColor: colors.muted,
  },
  capacityText: {
    width: 58,
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 10,
  },
  slotTextDisabled: {
    color: colors.muted,
  },
  slotBookedText: {
    color: colors.berry,
    fontFamily: fonts.bold,
  },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: {
    borderColor: colors.berry,
  },
  radioBooked: {
    borderColor: colors.berry,
    backgroundColor: colors.berry,
  },
  radioBookedText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 12,
    lineHeight: 14,
  },
  radioCore: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.berry,
  },
  bottomAction: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 88,
    minHeight: 80,
    borderRadius: radii.lg,
    backgroundColor: colors.ink,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  bottomLabel: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  bottomValue: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginTop: 3,
  },
  bottomCopy: {
    flex: 1,
    paddingRight: 12,
  },
  continueButton: {
    backgroundColor: colors.berry,
    height: 48,
    borderRadius: 15,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  continueButtonDisabled: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  continueText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  continueTextDisabled: {
    color: 'rgba(255,255,255,0.42)',
  },
  continueArrow: {
    color: colors.white,
    fontFamily: fonts.medium,
    fontSize: 19,
  },
  emptySlots: {
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: 18,
    alignItems: 'center',
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
    textAlign: 'center',
  },
});
