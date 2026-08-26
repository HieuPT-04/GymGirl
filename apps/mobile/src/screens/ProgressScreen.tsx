import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { FadeUp, NavGlyph, PressScale, ProgressRing, SectionTitle } from '../components/Primitives';
import { FinalAssessment, Measurement } from '../data';
import { colors, fonts, radii, shadow } from '../theme';

export function ProgressScreen({
  completedCount,
  totalSessions,
  measurements,
  finalAssessment,
  assessmentHistory,
  currentMetrics,
  onOpenFinalResult,
  onOpenAssessment,
}: {
  completedCount: number;
  totalSessions: number;
  measurements: Measurement[];
  finalAssessment?: FinalAssessment;
  assessmentHistory: FinalAssessment[];
  currentMetrics?: { weight: number; height: number; bodyFat: number; muscle: number; chest: number; waist: number; hip: number };
  onOpenFinalResult: (assessmentId?: string) => void;
  onOpenAssessment: () => void;
}) {
  const packageTotal = Math.max(totalSessions, 0);
  const hasPackage = packageTotal > 0;
  const progress = packageTotal ? Math.min(completedCount / packageTotal, 1) : 0;
  const finalResult = finalAssessment?.status === 'COMPLETED' ? finalAssessment.final : undefined;
  const previousAssessments = assessmentHistory.filter((assessment) => assessment.id !== finalAssessment?.id);
  const hasFinalResult = Boolean(finalResult);
  const initialResult = finalAssessment?.initial ?? currentMetrics;
  const metricCards = initialResult ? [
    { id: 'weight', label: 'Cân nặng', value: initialResult.weight, unit: 'kg' },
    { id: 'height', label: 'Chiều cao', value: initialResult.height, unit: 'cm' },
    { id: 'waist', label: 'Vòng eo', value: initialResult.waist, unit: 'cm' },
    { id: 'chest', label: 'Vòng ngực', value: initialResult.chest, unit: 'cm' },
    { id: 'hip', label: 'Vòng mông', value: initialResult.hip, unit: 'cm' },
  ].filter((metric) => metric.value > 0) : [];
  const journeyTitle = !hasPackage ? 'Sẵn sàng bắt đầu' : completedCount >= packageTotal ? 'Bạn đã hoàn thành hành trình' : completedCount >= 8 ? 'Bạn đang ở chặng Bứt phá' : completedCount >= 4 ? 'Bạn đang ở chặng Tăng tốc' : completedCount > 0 ? 'Bạn đã bắt đầu hành trình' : 'Sẵn sàng bắt đầu';
  const milestones = [
    { label: 'Khởi động', count: 0, glyph: '⚑' },
    { label: 'Tăng tốc', count: 4, glyph: 'ϟ' },
    { label: 'Bứt phá', count: 8, glyph: '↗' },
    { label: 'Về đích', count: 12, glyph: '♕' },
  ];
  const currentMilestoneIndex = completedCount >= 12 ? 3 : completedCount >= 8 ? 2 : completedCount >= 4 ? 1 : 0;
  const weightPoints = measurements.slice().reverse().map((item) => Number.parseFloat(item.weight)).filter(Number.isFinite);
  const weightMin = weightPoints.length ? Math.min(...weightPoints) : 0;
  const weightMax = weightPoints.length ? Math.max(...weightPoints) : 0;
  const chartPath = weightPoints.map((value, index) => {
    const x = weightPoints.length === 1 ? 150 : 8 + (284 * index) / (weightPoints.length - 1);
    const y = weightMax === weightMin ? 64 : 18 + ((weightMax - value) / (weightMax - weightMin)) * 86;
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
  }).join(' ');

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      bounces={false}
      alwaysBounceVertical={false}
      overScrollMode="never"
      contentContainerStyle={styles.content}
    >
      <FadeUp>
        <View style={styles.progressKickerRow}><Text style={styles.kicker}>TIẾN TRÌNH</Text><View style={styles.progressKickerLine} /></View>
        <Text style={styles.title}>Cơ thể đang kể một câu chuyện đẹp.</Text>
        <Text style={styles.subtitle}>So sánh từ lần đo đầu tiên trong gói hiện tại.</Text>
      </FadeUp>

      <FadeUp delay={80} style={styles.overviewCard}>
        <View style={styles.overviewGlow} />
        <View style={styles.overviewWave} />
        <View style={styles.overviewHeader}>
          <View style={styles.overviewCopy}>
            <View style={styles.overviewLabelRow}>
              <View style={styles.overviewCalendarIcon}><NavGlyph type="calendar" active /></View>
              <Text style={styles.overviewLabel}>HÀNH TRÌNH CỦA BẠN</Text>
            </View>
            <Text style={styles.overviewTitle}>{journeyTitle}</Text>
          </View>
          <ProgressRing progress={progress} size={82} strokeWidth={5} value={`${Math.round(progress * 100)}%`} label={hasFinalResult ? 'đã đánh giá' : 'hoàn thành'} />
        </View>
        <View style={styles.milestoneRow}>
          {milestones.map((milestone, index) => {
            const active = index === currentMilestoneIndex;
            const connectorReached = index < currentMilestoneIndex;
            return (
              <View key={milestone.label} style={styles.milestoneItem}>
                {index < milestones.length - 1 ? <View style={[styles.milestoneConnector, connectorReached && styles.milestoneConnectorActive]} /> : null}
                <View style={[styles.milestoneIcon, active && styles.milestoneIconActive]}><Text style={[styles.milestoneGlyph, active && styles.milestoneGlyphActive]}>{milestone.glyph}</Text></View>
                <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.9} style={[styles.milestoneLabel, active && styles.milestoneLabelActive]}>{milestone.label}</Text>
                <Text style={[styles.milestoneCount, active && styles.milestoneCountActive]}>{milestone.count} buổi</Text>
              </View>
            );
          })}
        </View>
      </FadeUp>

      {hasFinalResult ? (
        <FadeUp delay={115}>
          <PressScale onPress={() => onOpenFinalResult(finalAssessment?.id)} containerStyle={styles.resultSnapshotContainer} style={styles.resultSnapshot}>
            <View style={styles.resultSnapshotHeading}><View><Text style={styles.resultSnapshotKicker}>KẾT QUẢ CUỐI GÓI</Text><Text style={styles.resultSnapshotTitle}>Thay đổi của bạn</Text></View><Text style={styles.resultSnapshotDate}>{finalAssessment!.completedAt}</Text></View>
            <View style={styles.finalResultGrid}>
              <View><Text style={styles.finalResultMetric}>−{(finalAssessment!.initial.weight - finalResult!.weight).toFixed(1).replace('.0', '')} kg</Text><Text style={styles.finalResultLabel}>cân nặng</Text></View>
              <View><Text style={styles.finalResultMetric}>−{(finalAssessment!.initial.waist - finalResult!.waist).toFixed(1).replace('.0', '')} cm</Text><Text style={styles.finalResultLabel}>vòng eo</Text></View>
              <View><Text style={styles.finalResultMetric}>−{(finalAssessment!.initial.hip - finalResult!.hip).toFixed(1).replace('.0', '')} cm</Text><Text style={styles.finalResultLabel}>vòng mông</Text></View>
            </View>
          </PressScale>
        </FadeUp>
      ) : (
        <FadeUp delay={115} style={styles.measureGuide}>
          <Text style={styles.measureGuideTitle}>{hasPackage ? `Đo cuối gói sẽ mở khi bạn hoàn thành ${packageTotal}/${packageTotal} buổi.` : 'Chưa có gói để theo dõi tiến trình.'}</Text>
          <PressScale onPress={onOpenAssessment} style={styles.measureGuideButton}><Text style={styles.measureGuideButtonText}>Xem điều kiện đánh giá</Text></PressScale>
        </FadeUp>
      )}

      {previousAssessments.length ? (
        <FadeUp delay={135} style={styles.section}>
          <SectionTitle title="Kết quả các gói trước" />
          <View style={styles.historyCard}>
            {previousAssessments.map((assessment, index) => (
              <PressScale
                key={assessment.id}
                onPress={() => onOpenFinalResult(assessment.id)}
                style={[styles.previousResultRow, index < previousAssessments.length - 1 && styles.historyBorder]}
              >
                <View style={styles.previousResultCopy}>
                  <Text style={styles.historySession}>{assessment.packageName}</Text>
                  <Text style={styles.historyDate}>Hoàn thành {assessment.completedAt}</Text>
                </View>
                <View style={styles.previousResultMetric}>
                  <Text style={styles.previousResultValue}>
                    {assessment.final ? `${assessment.initial.weight} → ${assessment.final.weight} kg` : 'Đã hoàn thành'}
                  </Text>
                  <Text style={styles.previousResultAction}>Xem kết quả ›</Text>
                </View>
              </PressScale>
            ))}
          </View>
        </FadeUp>
      ) : null}

      <FadeUp delay={150} style={styles.section}>
        <SectionTitle title="Chỉ số ban đầu" />
        <View style={styles.metricsGrid}>
          {metricCards.map((metric, index) => (
            <View key={metric.id} style={styles.metricCard}>
              <Text style={styles.metricLabel}>{metric.label}</Text>
              <View style={styles.metricValueRow}>
                <Text style={styles.metricValue}>{metric.value.toFixed(1).replace('.0', '')}</Text>
                <Text style={styles.metricUnit}>{metric.unit}</Text>
              </View>
            </View>
          ))}
        </View>
      </FadeUp>

      <FadeUp delay={220} style={styles.section}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={styles.chartTitle}>Cân nặng</Text>
            <Text style={styles.chartSubtitle}>{measurements.length > 1 ? `${measurements.at(-1)?.date} — ${measurements[0]?.date}` : measurements[0]?.date ?? 'Chưa có số đo'}</Text>
          </View>
          {weightPoints.length > 1 && weightPoints[0] ? <View style={styles.chartDelta}>
            <Text style={styles.chartDeltaText}>{`${(((weightPoints.at(-1)! - weightPoints[0]) / weightPoints[0]) * 100).toFixed(1)}%`}</Text>
          </View> : null}
        </View>
        {weightPoints.length < 2 ? (
          <View style={styles.chartEmptyCard}>
            <View style={styles.chartEmptyDot} />
            <View style={styles.chartEmptyCopy}>
              <Text style={styles.chartEmptyTitle}>Chưa đủ dữ liệu để hiển thị xu hướng.</Text>
              <Text style={styles.chartEmptyBody}>Thêm lần đo tiếp theo để bắt đầu theo dõi thay đổi.</Text>
            </View>
          </View>
        ) : (
          <View style={styles.chartCard}>
            <View style={styles.chartLabels}>
              <Text style={styles.chartAxis}>{weightMax.toFixed(1)}</Text>
              <Text style={styles.chartAxis}>{((weightMax + weightMin) / 2).toFixed(1)}</Text>
              <Text style={styles.chartAxis}>{weightMin.toFixed(1)}</Text>
            </View>
            <View style={styles.chartCanvas}>
              <View style={[styles.gridLine, { top: 8 }]} />
              <View style={[styles.gridLine, { top: 58 }]} />
              <View style={[styles.gridLine, { top: 108 }]} />
              <Svg width="100%" height="128" viewBox="0 0 300 128">
                <Path d={chartPath} fill="none" stroke={colors.berry} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                {weightPoints.map((value, index) => {
                  const cx = 8 + (284 * index) / (weightPoints.length - 1);
                  const cy = weightMax === weightMin ? 64 : 18 + ((weightMax - value) / (weightMax - weightMin)) * 86;
                  return <Circle key={`${value}-${index}`} cx={cx} cy={cy} r="4" fill={colors.berry} />;
                })}
              </Svg>
            </View>
            <View style={styles.chartDates}>
              <Text style={styles.chartDate}>{measurements.at(-1)?.date ?? '—'}</Text>
              <Text style={styles.chartDate}>{measurements.length > 2 ? measurements[Math.floor(measurements.length / 2)].date : ''}</Text>
              <Text style={styles.chartDate}>{measurements[0]?.date ?? ''}</Text>
            </View>
          </View>
        )}
      </FadeUp>

      <FadeUp delay={280} style={styles.section}>
        <SectionTitle title="Lịch sử số đo" />
        <View style={styles.historyCard}>
          {measurements.map((item, index) => (
            <View key={item.id} style={[styles.historyRow, index < measurements.length - 1 && styles.historyBorder]}>
              <View style={[styles.historyMarker, index === 0 && styles.historyMarkerActive]} />
              <View style={styles.historyInfo}>
                <Text style={styles.historySession}>{item.session}</Text>
                <Text style={styles.historyDate}>{item.date}</Text>
              </View>
              <View style={styles.historyMetric}>
                <Text style={styles.historyMetricValue}>{item.weight}</Text>
                <Text style={styles.historyMetricLabel}>cân nặng</Text>
              </View>
              <View style={styles.historyMetric}>
                <Text style={styles.historyMetricValue}>{item.waist}</Text>
                <Text style={styles.historyMetricLabel}>vòng eo</Text>
              </View>
            </View>
          ))}
        </View>
      </FadeUp>
    </ScrollView>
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
    marginBottom: 0,
  },
  progressKickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 11,
  },
  progressKickerLine: {
    width: 42,
    height: 2,
    borderRadius: 2,
    backgroundColor: colors.coral,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.55,
    maxWidth: 335,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
  },
  overviewCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.xl,
    marginTop: 26,
    paddingTop: 24,
    paddingRight: 24,
    paddingBottom: 18,
    paddingLeft: 18,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
    ...shadow,
  },
  overviewGlow: {
    position: 'absolute',
    width: 126,
    height: 126,
    borderRadius: 63,
    right: -62,
    bottom: -78,
    backgroundColor: colors.berrySoft,
    opacity: 0.72,
  },
  overviewWave: {
    position: 'absolute',
    width: 118,
    height: 70,
    borderRadius: 59,
    right: -20,
    bottom: -43,
    backgroundColor: colors.coralSoft,
    opacity: 0.38,
    transform: [{ rotate: '-12deg' }],
  },
  overviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 82,
  },
  overviewCopy: {
    flex: 1,
    paddingRight: 12,
    zIndex: 1,
  },
  overviewLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  overviewCalendarIcon: {
    width: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ scale: 0.7 }],
  },
  overviewLabel: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.3,
  },
  overviewTitle: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 18,
    lineHeight: 23,
    marginTop: 12,
  },
  milestoneRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: 21,
  },
  milestoneItem: {
    flex: 1,
    alignItems: 'center',
    position: 'relative',
  },
  milestoneIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.surfaceWarm,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  milestoneIconActive: {
    backgroundColor: colors.berry,
    borderColor: colors.berry,
  },
  milestoneGlyph: {
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  milestoneGlyphActive: {
    color: colors.white,
  },
  milestoneConnector: {
    position: 'absolute',
    top: 14.5,
    left: '50%',
    right: '-50%',
    height: 1,
    backgroundColor: colors.line,
    zIndex: 0,
  },
  milestoneConnectorActive: {
    backgroundColor: colors.berry,
  },
  milestoneLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 10,
    lineHeight: 14,
    height: 14,
    marginTop: 7,
    textAlign: 'center',
  },
  milestoneLabelActive: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
  },
  milestoneCount: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 9,
    lineHeight: 13,
    height: 13,
    marginTop: 3,
    textAlign: 'center',
  },
  milestoneCountActive: {
    color: colors.berry,
  },
  section: {
    marginTop: 28,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  actionButton: {
    flex: 1,
    height: 48,
    borderRadius: 16,
    backgroundColor: colors.berry,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionButtonDark: {
    backgroundColor: colors.ink,
  },
  resultSnapshot: {
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 17,
    marginTop: 16,
  },
  resultSnapshotContainer: {
    alignSelf: 'stretch',
  },
  resultSnapshotHeading: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  resultSnapshotKicker: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 1.1,
  },
  resultSnapshotTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 17,
    marginTop: 4,
  },
  resultSnapshotDate: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
  },
  finalResultGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 18,
  },
  finalResultMetric: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  finalResultLabel: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 2,
  },
  measureGuide: {
    borderRadius: radii.lg,
    backgroundColor: colors.berrySoft,
    padding: 16,
    marginTop: 18,
  },
  measureGuideTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    lineHeight: 20,
  },
  measureGuideButton: {
    height: 42,
    borderRadius: 14,
    backgroundColor: colors.berry,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  measureGuideButtonText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  actionButtonText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  actionButtonTextDark: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 10,
  },
  metricCard: {
    width: '48.5%',
    minHeight: 108,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 15,
  },
  metricLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  metricValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 11,
  },
  metricValue: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 31,
    letterSpacing: -0.8,
  },
  metricUnit: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginLeft: 4,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  chartTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 20,
  },
  chartSubtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 3,
  },
  chartDelta: {
    backgroundColor: colors.successSoft,
    borderRadius: 11,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  chartDeltaText: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  chartCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radii.lg,
    padding: 16,
    flexDirection: 'row',
    minHeight: 184,
  },
  chartLabels: {
    width: 24,
    height: 128,
    justifyContent: 'space-between',
    paddingVertical: 1,
  },
  chartAxis: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 9,
  },
  chartCanvas: {
    flex: 1,
    height: 128,
    position: 'relative',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: colors.line,
  },
  chartPoint: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.berry,
  },
  chartDates: {
    position: 'absolute',
    left: 41,
    right: 16,
    bottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  chartDate: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 9,
  },
  chartEmptyCard: {
    minHeight: 104,
    borderRadius: radii.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
  },
  chartEmptyDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.berry,
    marginRight: 12,
  },
  chartEmptyCopy: {
    flex: 1,
  },
  chartEmptyTitle: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 17,
  },
  chartEmptyBody: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  historyCard: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 16,
  },
  previousResultRow: {
    minHeight: 78,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  previousResultCopy: {
    flex: 1,
  },
  previousResultMetric: {
    alignItems: 'flex-end',
  },
  previousResultValue: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  previousResultAction: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    marginTop: 4,
  },
  historyRow: {
    minHeight: 74,
    flexDirection: 'row',
    alignItems: 'center',
  },
  historyBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  historyMarker: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.line,
    marginRight: 11,
  },
  historyMarkerActive: {
    backgroundColor: colors.berry,
  },
  historyInfo: {
    flex: 1,
  },
  historySession: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  historyDate: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    marginTop: 3,
  },
  historyMetric: {
    width: 70,
    alignItems: 'flex-end',
  },
  historyMetricValue: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  historyMetricLabel: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 9,
    marginTop: 2,
  },
});
