import { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import { FadeUp, PressScale, SegmentedControl } from '../components/Primitives';
import { HistoryBooking, ScheduleBooking } from '../data';
import { colors, fonts, radii } from '../theme';

export function ScheduleScreen({
  mode,
  onModeChange,
  onCancel,
  onOpenDetail,
  onBook,
  upcoming,
  history,
  cancelled,
  noShows,
  completedCount,
  totalSessions,
}: {
  mode: string;
  onModeChange: (mode: string) => void;
  onCancel: (booking: ScheduleBooking) => void;
  onOpenDetail: (booking: ScheduleBooking) => void;
  onBook: () => void;
  upcoming: ScheduleBooking[];
  history: HistoryBooking[];
  cancelled: HistoryBooking[];
  noShows: HistoryBooking[];
  completedCount: number;
  totalSessions: number;
}) {
  const [selectedHistory, setSelectedHistory] = useState<HistoryBooking | null>(null);
  const packageTotal = Math.max(totalSessions, 0);
  const packageProgress = packageTotal ? Math.min(completedCount / packageTotal, 1) : 0;
  return (
    <>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <FadeUp>
        <Text style={styles.kicker}>LỊCH CỦA TÔI</Text>
        <Text style={styles.title}>Mọi buổi tập, một nơi.</Text>
        <Text style={styles.subtitle}>Quản lý lịch tập và theo dõi trạng thái PT của bạn tại đây.</Text>
      </FadeUp>

      <FadeUp delay={70} style={styles.segmentWrap}>
        <SegmentedControl
          options={['Sắp tới', 'Đã hoàn thành', 'Đã hủy', 'Không đến']}
          displayLabels={{ 'Đã hoàn thành': 'Hoàn thành', 'Không đến': 'Vắng' }}
          variant="underline"
          value={mode}
          onChange={onModeChange}
        />
      </FadeUp>

      {mode === 'Sắp tới' ? (
        <View style={styles.list}>
          {upcoming.length > 0 ? upcoming.map((item, index) => (
            <FadeUp key={item.id} delay={130 + index * 70}>
              <View style={styles.scheduleCard}>
                <View style={styles.cardTop}>
                  <View style={styles.dateBlock}>
                    <Text style={styles.dateValue}>{item.date}</Text>
                    <Text style={styles.dateMonth}>{item.month}</Text>
                  </View>
                  <View style={styles.mainInfo}>
                    <Text style={styles.dayText}>{item.day}</Text>
                    <Text style={styles.timeText}>{item.time}</Text>
                  </View>
                  <View style={[styles.statusPill, item.status === 'Đã đăng ký' && styles.statusPillPending]}>
                    <Text style={[styles.statusText, item.status === 'Đã đăng ký' && styles.statusTextPending]}>{item.status}</Text>
                  </View>
                </View>
                <View style={styles.cardDivider} />
                <View style={styles.ptStatusBlock}>
                  <View style={styles.ptStatusIcon} accessibilityLabel="Trạng thái PT">
                    <View style={styles.ptStatusHead} />
                    <View style={styles.ptStatusShoulders} />
                  </View>
                  <View style={styles.ptStatusCopy}>
                    <Text style={styles.detailLabel}>TRẠNG THÁI PT</Text>
                    <Text style={styles.detailValue}>
                      {item.rawStatus === 'ASSIGNED' && item.coach && item.coach !== 'PT sẽ được thông báo' ? item.coach : 'Đang sắp xếp PT'}
                    </Text>
                    <Text style={styles.ptStatusHint}>
                      {item.rawStatus === 'ASSIGNED' ? 'PT đã được xác nhận cho buổi này.' : 'Bạn sẽ được thông báo khi có PT.'}
                    </Text>
                  </View>
                </View>
                <View style={styles.cardActions}>
                  {['REGISTERED', 'ASSIGNED'].includes(item.rawStatus) ? <PressScale onPress={() => onCancel(item)} containerStyle={styles.scheduleActionContainer} style={styles.secondaryButton}>
                    <Text style={styles.secondaryText}>Hủy lịch</Text>
                  </PressScale> : null}
                  <PressScale onPress={() => onOpenDetail(item)} containerStyle={styles.scheduleActionContainer} style={styles.primaryButton}>
                    <Text style={styles.primaryText}>Xem chi tiết</Text>
                    <Text style={styles.primaryArrow}>›</Text>
                  </PressScale>
                </View>
              </View>
            </FadeUp>
          )) : (
            <FadeUp delay={130} style={styles.emptyCard}>
              <View style={styles.emptyCalendar}>
                <View style={styles.emptyCalendarFrame}>
                  <View style={styles.emptyCalendarTop} />
                  <View style={styles.emptyCalendarLine} />
                  <View style={styles.emptyCalendarGrid}>
                    <View style={styles.emptyCalendarDot} /><View style={styles.emptyCalendarDot} /><View style={styles.emptyCalendarDot} />
                    <View style={styles.emptyCalendarDot} /><View style={styles.emptyCalendarDot} /><View style={styles.emptyCalendarDot} />
                  </View>
                </View>
              </View>
              <Text style={styles.emptyTitle}>Bạn chưa có lịch sắp tới</Text>
              <Text style={styles.emptyText}>Chọn một khung giờ phù hợp để giữ chỗ cho buổi tập tiếp theo.</Text>
              <PressScale onPress={onBook} style={styles.emptyButton}>
                <Text style={styles.emptyButtonText}>Đặt lịch mới</Text><Text style={styles.emptyButtonArrow}>→</Text>
              </PressScale>
            </FadeUp>
          )}
          <FadeUp delay={290} style={styles.notice}>
            <View style={styles.noticeMark}>
              <Text style={styles.noticeMarkText}>i</Text>
            </View>
            <View style={styles.noticeCopy}>
              <Text style={styles.noticeTitle}>Linh hoạt theo lịch của bạn</Text>
              <Text style={styles.noticeText}>Bạn có thể hủy trước giờ tập. Chính sách trừ buổi được áp dụng theo quy định phòng gym.</Text>
            </View>
          </FadeUp>
        </View>
      ) : mode === 'Đã hoàn thành' ? (
        <View style={styles.list}>
          <FadeUp delay={120} style={styles.historySummary}>
            <Text style={styles.historyNumber}>{completedCount}</Text>
            <View>
              <Text style={styles.historyTitle}>buổi đã hoàn thành</Text>
              <Text style={styles.historyCaption}>trong gói tập hiện tại</Text>
            </View>
            <View style={styles.historyProgress}>
              <View style={[styles.historyProgressFill, { width: `${packageProgress * 100}%` }]} />
            </View>
          </FadeUp>
          {history.map((item, index) => (
            <FadeUp key={item.id} delay={180 + index * 60}>
              <PressScale onPress={() => setSelectedHistory(item)} style={styles.historyItem}>
                <View style={styles.historyDate}>
                <Text style={styles.historyDateText}>{item.date}</Text>
                <Text style={styles.historyTimeText}>{item.time}</Text>
                </View>
                <View style={styles.historyLine}>
                <View style={styles.historyDot} />
                </View>
                <View style={styles.historyBody}>
                <Text style={styles.historyResult}>{item.result}</Text>
                <Text style={styles.historyNote}>{item.note}</Text>
                <Text style={styles.historyLink}>Xem chi tiết ›</Text>
                </View>
              </PressScale>
            </FadeUp>
          ))}
        </View>
      ) : (
        <View style={styles.list}>
          {(mode === 'Đã hủy' ? cancelled : noShows).length > 0 ? (mode === 'Đã hủy' ? cancelled : noShows).map((item, index) => (
            <FadeUp key={item.id} delay={130 + index * 60} style={styles.historyItem}>
              <View style={styles.historyDate}><Text style={styles.historyDateText}>{item.date}</Text><Text style={styles.historyTimeText}>{item.time}</Text></View>
              <View style={styles.historyLine}><View style={[styles.historyDot, mode === 'Đã hủy' && styles.historyDotCancelled]} /></View>
              <View style={styles.historyBody}><Text style={[styles.historyResult, mode === 'Đã hủy' && styles.historyResultCancelled]}>{item.result}</Text><Text style={styles.historyNote}>{item.note}</Text></View>
            </FadeUp>
          )) : <FadeUp delay={130} style={styles.emptyCard}>
              <View style={styles.emptyCalendar}><Text style={styles.emptyCalendarText}>{mode === 'Đã hủy' ? '×' : '!'}</Text></View>
              <Text style={styles.emptyTitle}>{mode}</Text>
              <Text style={styles.emptyText}>{mode === 'Đã hủy' ? 'Chưa có lịch nào bị hủy trong gói hiện tại.' : 'Chưa có buổi nào được đánh dấu không đến.'}</Text>
            </FadeUp>}
        </View>
      )}
    </ScrollView>
    <Modal visible={selectedHistory !== null} transparent animationType="fade" onRequestClose={() => setSelectedHistory(null)}>
      <View style={styles.historyModalBackdrop}>
        <View style={styles.historyModal}>
          <View style={styles.historyModalHandle} />
          <Text style={styles.historyModalKicker}>BUỔI TẬP ĐÃ HOÀN THÀNH</Text>
          <Text style={styles.historyModalTitle}>{selectedHistory?.date} · {selectedHistory?.time}</Text>
          <Text style={styles.historyModalBody}>{selectedHistory?.note}</Text>
          <View style={styles.historyModalNotice}><Text style={styles.historyModalNoticeText}>{packageTotal ? `Buổi này đã được tính vào gói ${packageTotal} buổi của bạn.` : 'Buổi này đã được ghi nhận trong lịch sử tập.'}</Text></View>
          <PressScale onPress={() => setSelectedHistory(null)} style={styles.historyModalButton}><Text style={styles.historyModalButtonText}>Đóng</Text></PressScale>
        </View>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 120,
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
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
    maxWidth: 350,
  },
  segmentWrap: {
    marginTop: 28,
  },
  list: {
    marginTop: 22,
  },
  scheduleCard: {
    backgroundColor: '#FFFCFB',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E8D9D5',
    padding: 20,
    marginBottom: 14,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dateBlock: {
    width: 66,
    alignItems: 'center',
    paddingRight: 12,
    borderRightWidth: 1,
    borderRightColor: colors.line,
  },
  dateValue: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 31,
    lineHeight: 33,
  },
  dateMonth: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 8,
    letterSpacing: 0.7,
  },
  mainInfo: {
    flex: 1,
  },
  dayText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  timeText: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 19,
    marginTop: 3,
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 7,
    backgroundColor: colors.successSoft,
  },
  statusPillPending: {
    backgroundColor: colors.coralSoft,
  },
  statusText: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 10,
  },
  statusTextPending: {
    color: '#A54A3B',
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.line,
    marginVertical: 18,
  },
  ptStatusBlock: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 15,
    backgroundColor: '#FCF6F3',
    padding: 14,
  },
  ptStatusIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ptStatusHead: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.berry,
    marginBottom: 4,
  },
  ptStatusShoulders: {
    width: 25,
    height: 13,
    borderWidth: 2,
    borderColor: colors.berry,
    borderBottomWidth: 0,
    borderTopLeftRadius: 13,
    borderTopRightRadius: 13,
  },
  ptStatusCopy: {
    flex: 1,
    marginLeft: 12,
  },
  detailLabel: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 9,
    letterSpacing: 1,
    marginBottom: 5,
  },
  detailValue: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  ptStatusHint: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 3,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  scheduleActionContainer: {
    flex: 1,
  },
  secondaryButton: {
    width: '100%',
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: '#E7C5CF',
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  primaryButton: {
    width: '100%',
    height: 48,
    borderRadius: 15,
    backgroundColor: colors.berry,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  primaryArrow: {
    color: colors.coral,
    fontFamily: fonts.medium,
    fontSize: 19,
    marginLeft: 4,
  },
  completeButton: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completeText: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  notice: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderRadius: 20,
    backgroundColor: colors.surfaceWarm,
    marginTop: 4,
  },
  noticeMark: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.berry,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeMarkText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  noticeText: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  noticeCopy: {
    flex: 1,
  },
  noticeTitle: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    marginBottom: 3,
  },
  emptyCard: {
    borderRadius: 22,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 20,
    alignItems: 'center',
    marginBottom: 12,
  },
  emptyCardHeader: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  emptyBadge: {
    backgroundColor: colors.berrySoft,
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  emptyBadgeText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.2,
  },
  emptyCount: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  emptyCalendar: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: colors.berrySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyCalendarText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 28,
    lineHeight: 30,
  },
  emptyCalendarFrame: {
    width: 33,
    height: 31,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.berry,
    overflow: 'hidden',
  },
  emptyCalendarTop: {
    height: 7,
    backgroundColor: colors.berry,
  },
  emptyCalendarLine: {
    height: 1.5,
    backgroundColor: colors.berry,
    marginHorizontal: 4,
    marginTop: 4,
  },
  emptyCalendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    paddingHorizontal: 6,
    paddingTop: 4,
  },
  emptyCalendarDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.coral,
  },
  emptyTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 17,
  },
  emptyText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
    marginTop: 7,
  },
  emptyButton: {
    height: 46,
    borderRadius: radii.pill,
    backgroundColor: colors.berry,
    paddingHorizontal: 20,
    minWidth: 156,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  emptyButtonText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  emptyButtonArrow: {
    color: colors.coral,
    fontFamily: fonts.semiBold,
    fontSize: 18,
    marginLeft: 8,
  },
  historySummary: {
    backgroundColor: colors.ink,
    borderRadius: radii.lg,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 24,
    overflow: 'hidden',
  },
  historyNumber: {
    color: colors.coral,
    fontFamily: fonts.bold,
    fontSize: 48,
    lineHeight: 52,
    marginRight: 13,
  },
  historyTitle: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  historyCaption: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 2,
  },
  historyProgress: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  historyProgressFill: {
    width: '66.67%',
    height: 4,
    backgroundColor: colors.coral,
  },
  historyItem: {
    minHeight: 78,
    flexDirection: 'row',
  },
  historyDate: {
    width: 64,
    paddingTop: 3,
  },
  historyDateText: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  historyTimeText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 3,
  },
  historyLine: {
    width: 22,
    alignItems: 'center',
    borderLeftWidth: 1,
    borderLeftColor: colors.line,
  },
  historyDot: {
    position: 'absolute',
    top: 5,
    left: -5,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.berry,
    borderWidth: 2,
    borderColor: colors.canvas,
  },
  historyDotCancelled: {
    backgroundColor: colors.coral,
  },
  historyBody: {
    flex: 1,
    paddingLeft: 7,
  },
  historyResult: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  historyResultCancelled: {
    color: '#A54A3B',
  },
  historyNote: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
  },
  historyLink: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    marginTop: 7,
  },
  historyModalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(33,25,28,0.58)',
    padding: 12,
  },
  historyModal: {
    maxWidth: 430,
    width: '100%',
    alignSelf: 'center',
    borderRadius: 26,
    backgroundColor: colors.surface,
    padding: 22,
  },
  historyModalHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    alignSelf: 'center',
    marginBottom: 20,
  },
  historyModalKicker: {
    color: colors.success,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.2,
  },
  historyModalTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 23,
    marginTop: 7,
  },
  historyModalBody: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 6,
  },
  historyModalNotice: {
    borderRadius: 15,
    backgroundColor: colors.successSoft,
    padding: 14,
    marginTop: 18,
  },
  historyModalNoticeText: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    lineHeight: 18,
  },
  historyModalButton: {
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  historyModalButtonText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
});
