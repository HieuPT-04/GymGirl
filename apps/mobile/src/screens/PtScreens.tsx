import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { FadeUp, PressScale, SectionTitle } from '../components/Primitives';
import { ClassSessionHistory, FinalAssessment, PtEmploymentChangeRequest, PtEmploymentType, PtScheduleChangeRequest, PtWorkSchedule, ScheduleBooking, workTimeSlots, weekDays } from '../data';
import type { BackendCoach } from '../services/backendApi';
import { colors, fonts, radii } from '../theme';

const emptyScheduleSlots: string[] = [];

export function PtScheduleScreen({ employmentType, approvedPartTimeSlots, pendingEmploymentType, pendingScheduleRequest, scheduleRequests = [], days = weekDays, onSubmitScheduleRequest }: { employmentType: PtEmploymentType; approvedPartTimeSlots: PtWorkSchedule; pendingEmploymentType?: PtEmploymentType; pendingScheduleRequest: PtScheduleChangeRequest | null; scheduleRequests?: PtScheduleChangeRequest[]; days?: typeof weekDays; onSubmitScheduleRequest: (request: PtScheduleChangeRequest) => Promise<boolean> }) {
  const [selectedDay, setSelectedDay] = useState(days[0]?.id ?? 'mon');
  const [selectedSlots, setSelectedSlots] = useState<string[]>([]);
  const [status, setStatus] = useState<'DRAFT' | 'PENDING' | 'APPROVED'>('DRAFT');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveDayId, setLeaveDayId] = useState(days[0]?.id ?? 'mon');
  const [leaveStartTime, setLeaveStartTime] = useState('05:00');
  const [leaveEndTime, setLeaveEndTime] = useState('22:00');
  const [leaveReason, setLeaveReason] = useState('');
  const scheduleRequestPending = pendingScheduleRequest?.status === 'PENDING';
  const selectedDayLabel = days.find((day) => day.id === selectedDay)?.fullLabel ?? 'Thứ Hai';
  const leaveDay = days.find((day) => day.id === leaveDayId) ?? days[0];
  const leaveReasonValid = leaveReason.trim().length >= 3;
  const leaveTimeValid = leaveStartTime < leaveEndTime;
  const leaveValid = Boolean(leaveDay && leaveReasonValid && leaveTimeValid);
  const approvedForDay = approvedPartTimeSlots[selectedDayLabel] ?? emptyScheduleSlots;
  const approvedSlotIds = useMemo(() => workTimeSlots.filter((slot) => approvedForDay.includes(`${slot.time} — ${slot.endTime}`)).map((slot) => slot.id), [approvedForDay]);
  const newSlotCount = selectedSlots.filter((id) => !approvedSlotIds.includes(id)).length;
  const removedSlotCount = approvedSlotIds.filter((id) => !selectedSlots.includes(id)).length;
  const changedSlotCount = newSlotCount + removedSlotCount;

  useEffect(() => {
    if (!days.some((day) => day.id === selectedDay)) setSelectedDay(days[0]?.id ?? 'mon');
  }, [days, selectedDay]);

  useEffect(() => {
    setSelectedSlots(approvedSlotIds);
    setStatus(approvedSlotIds.length ? 'APPROVED' : 'DRAFT');
    setSubmitted(false);
  }, [approvedSlotIds, selectedDay]);

  const toggleSlot = (id: string) => {
    setStatus('DRAFT');
    setSubmitted(false);
    setSelectedSlots((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  };
  const submitRequest = async (request: PtScheduleChangeRequest) => {
    setSubmitting(true);
    const saved = await onSubmitScheduleRequest(request);
    setSubmitting(false);
    if (!saved) return false;
    setStatus(request.type === 'AVAILABILITY' ? 'APPROVED' : 'PENDING');
    setSubmitted(true);
    return true;
  };
  const submitLeaveRequest = async () => {
    if (!leaveDay || !leaveValid) return;
    const saved = await submitRequest({
      id: `leave-${Date.now()}`,
      type: 'SHIFT_CHANGE',
      day: leaveDay.fullLabel,
      slots: [`${leaveStartTime} — ${leaveEndTime}`],
      status: 'PENDING',
      startsAt: `${leaveDay.fullDate}|${leaveStartTime}`,
      endsAt: `${leaveDay.fullDate}|${leaveEndTime}`,
      reason: leaveReason.trim(),
    });
    if (saved) {
      setLeaveModalOpen(false);
      setLeaveReason('');
    }
  };
  const requestStatusLabel = (value: PtScheduleChangeRequest['status']) => ({ PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Từ chối' }[value]);

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.screenKeyboardAvoider}>
    <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.keyboardAwareContent}>
      <FadeUp>
        <Text style={styles.kicker}>PT · ĐĂNG KÝ LỊCH</Text>
        <Text style={styles.title}>{employmentType === 'FULL_TIME' ? 'Lịch làm việc cố định.' : 'Chọn ca làm tuần sau.'}</Text>
        <Text style={styles.subtitle}>{employmentType === 'FULL_TIME' ? 'Ca full-time được xếp cố định. Chỉ gửi yêu cầu khi bạn cần đổi hoặc nghỉ ca.' : 'Chọn các khung giờ có thể làm để hệ thống dùng khi điều phối tuần sau.'}</Text>
      </FadeUp>

      <FadeUp delay={80} style={styles.statusCard}>
        <Text style={styles.statusLabel}>{employmentType === 'FULL_TIME' ? 'Trạng thái ca cố định' : 'Trạng thái lịch đăng ký'}</Text>
        <Text style={styles.statusValue}>{status}</Text>
        <Text style={styles.statusCaption}>{employmentType === 'FULL_TIME' ? 'Mặc định khả dụng trong giờ mở cửa 05:00–22:00' : `${selectedSlots.length} ca đã chọn · Không cho trùng giờ`}</Text>
      </FadeUp>

      {pendingEmploymentType ? <FadeUp delay={110} style={styles.adminReviewNotice}>
        <View style={styles.adminReviewIcon}><Text style={styles.adminReviewIconText}>!</Text></View>
        <View style={styles.adminReviewCopy}><Text style={styles.adminReviewTitle}>Đang chờ admin duyệt thay đổi</Text><Text style={styles.adminReviewText}>Yêu cầu chuyển sang {pendingEmploymentType === 'FULL_TIME' ? 'Full-time' : 'Part-time'} đã được gửi. Lịch hiện tại vẫn đang áp dụng.</Text></View>
      </FadeUp> : null}

      {scheduleRequestPending ? <FadeUp delay={120} style={styles.adminReviewNotice}>
        <View style={styles.adminReviewIcon}><Text style={styles.adminReviewIconText}>!</Text></View>
        <View style={styles.adminReviewCopy}><Text style={styles.adminReviewTitle}>Lịch làm việc đang chờ admin duyệt</Text><Text style={styles.adminReviewText}>{pendingScheduleRequest.type === 'AVAILABILITY' ? 'Các ca bạn đăng ký cho tuần sau' : 'Yêu cầu đổi hoặc nghỉ ca'} đã được gửi. Bạn chưa thể tạo yêu cầu mới.</Text></View>
      </FadeUp> : null}

      <FadeUp delay={140}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.daysRow}>
          {days.map((day) => {
            const active = selectedDay === day.id;
            return (
              <PressScale key={day.id} onPress={() => setSelectedDay(day.id)} style={[styles.dayChip, active && styles.dayChipActive]}>
                <Text style={[styles.dayText, active && styles.dayTextActive]}>{day.label}</Text>
                <Text style={[styles.dayDate, active && styles.dayTextActive]}>{day.date}</Text>
              </PressScale>
            );
          })}
        </ScrollView>
      </FadeUp>

      {employmentType === 'FULL_TIME' ? <>
        <FadeUp delay={200} style={styles.section}>
          <SectionTitle title="Ca làm cố định" />
          <View style={styles.fixedShiftRow}>
            <View style={styles.fixedShiftIcon}><Text style={styles.fixedShiftIconText}>S</Text></View>
            <View style={styles.fixedShiftCopy}><Text style={styles.fixedShiftTime}>05:00 — 22:00</Text><Text style={styles.fixedShiftMeta}>Giờ mở cửa · {days.find((day) => day.id === selectedDay)?.fullLabel}</Text></View>
            <Text style={styles.fixedShiftLabel}>MẶC ĐỊNH</Text>
          </View>
          <View style={styles.fixedShiftHint}><Text style={styles.fixedShiftHintText}>Bạn không cần chọn lại từng giờ. Quản lý sẽ điều phối khách trong các ca đã cố định.</Text></View>
        </FadeUp>
        <FadeUp delay={240} style={styles.section}>
          <SectionTitle title="Theo dõi yêu cầu nghỉ" />
          {scheduleRequests.length ? scheduleRequests.slice(0, 5).map((item) => <View key={item.id} style={styles.leaveTrackCard}>
            <View style={styles.leaveTrackTop}>
              <View><Text style={styles.leaveTrackTime}>{item.day} · {item.slots[0] ?? 'Chưa có giờ'}</Text><Text style={styles.leaveTrackReason}>{item.reason}</Text></View>
              <View style={[styles.leaveStatusBadge, item.status === 'APPROVED' && styles.leaveStatusApproved, item.status === 'REJECTED' && styles.leaveStatusRejected]}><Text style={styles.leaveStatusText}>{requestStatusLabel(item.status)}</Text></View>
            </View>
            {item.reviewReason ? <Text style={styles.leaveReviewText}>Admin: {item.reviewReason}</Text> : null}
          </View>) : <View style={styles.fixedShiftHint}><Text style={styles.fixedShiftHintText}>Yêu cầu nghỉ hoặc đổi ca đã gửi sẽ được lưu tại đây để bạn theo dõi phản hồi của Admin.</Text></View>}
        </FadeUp>
        <FadeUp delay={300} style={styles.stickyAction}>
          {submitted ? <View style={styles.submittedNotice}><View style={styles.submittedCheck}><Text style={styles.submittedCheckText}>✓</Text></View><View><Text style={styles.submittedTitle}>Đã gửi yêu cầu đổi ca</Text><Text style={styles.submittedText}>Quản lý sẽ phản hồi lịch điều chỉnh sớm nhất.</Text></View></View> : null}
          <PressScale disabled={submitting || submitted || scheduleRequestPending} onPress={() => setLeaveModalOpen(true)} containerStyle={styles.fullWidthAction} style={[styles.primaryAction, (submitting || submitted || scheduleRequestPending) && styles.submittedAction]}>
            <Text style={styles.primaryActionText}>{submitting ? 'Đang gửi...' : submitted || scheduleRequestPending ? 'Yêu cầu đã gửi · PENDING' : 'Tạo yêu cầu nghỉ ca'}</Text>
          </PressScale>
        </FadeUp>
      </> : <>
        <FadeUp delay={200} style={styles.section}>
          <SectionTitle title="Ca có thể làm" action="Sao chép tuần trước" onAction={() => { setSelectedSlots(['slot-7', 'slot-8', 'slot-17', 'slot-18']); setStatus('DRAFT'); setSubmitted(false); }} />
          <View style={styles.approvedScheduleHint}><View style={styles.approvedScheduleDot} /><Text style={styles.approvedScheduleText}>Đã lưu: {approvedForDay.length} ca · Bật hoặc tắt ca rồi lưu thay đổi</Text></View>
          {workTimeSlots.map((slot) => {
            const active = selectedSlots.includes(slot.id);
            const approved = approvedSlotIds.includes(slot.id);
            return (
              <PressScale key={slot.id} onPress={() => toggleSlot(slot.id)} style={[styles.slotRow, active && styles.slotRowActive]}>
                <View><Text style={[styles.slotTime, active && styles.slotTimeActive]}>{slot.time} — {slot.endTime}</Text><Text style={[styles.slotMeta, active && styles.slotMetaActive]}>{approved && active ? 'Đã đồng bộ' : approved ? 'Sẽ hủy khi lưu' : `Tuần sau · ${selectedDayLabel}`}</Text></View>
                <View style={[styles.checkBox, active && styles.checkBoxActive]}>{active ? <Text style={styles.checkText}>✓</Text> : null}</View>
              </PressScale>
            );
          })}
        </FadeUp>
        <FadeUp delay={260} style={styles.stickyAction}>
          {submitted ? <View style={styles.submittedNotice}><View style={styles.submittedCheck}><Text style={styles.submittedCheckText}>✓</Text></View><View><Text style={styles.submittedTitle}>Đã lưu lịch làm việc</Text><Text style={styles.submittedText}>{selectedSlots.length} ca đã đồng bộ với hệ thống</Text></View></View> : null}
          <PressScale disabled={submitting || submitted || scheduleRequestPending || changedSlotCount === 0} onPress={() => void submitRequest({ id: `availability-${Date.now()}`, type: 'AVAILABILITY', day: selectedDayLabel, slots: workTimeSlots.filter((slot) => selectedSlots.includes(slot.id)).map((slot) => `${slot.time} — ${slot.endTime}`), status: 'PENDING' })} containerStyle={styles.fullWidthAction} style={[styles.primaryAction, (submitting || submitted || scheduleRequestPending || changedSlotCount === 0) && styles.submittedAction]}><Text style={styles.primaryActionText}>{submitting ? 'Đang lưu...' : submitted ? 'Lịch đã đồng bộ' : changedSlotCount ? `Lưu ${changedSlotCount} thay đổi` : 'Lịch chưa thay đổi'}</Text></PressScale>
        </FadeUp>
      </>}
      <Modal visible={leaveModalOpen} transparent animationType="fade" onRequestClose={() => setLeaveModalOpen(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 18 : 0} style={styles.keyboardModalAvoider}>
        <View style={styles.modalBackdrop}>
          <View style={styles.leaveModal}>
            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.leaveModalContent}>
            <Text style={styles.modalKicker}>PT · XIN NGHỈ CA</Text>
            <Text style={styles.leaveModalTitle}>Chọn rõ ngày và giờ nghỉ</Text>
            <Text style={styles.leaveModalCopy}>Admin cần biết chính xác khung giờ để kiểm tra lớp đang có và duyệt yêu cầu.</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.leaveDayRow}>
              {days.map((day) => {
                const active = leaveDayId === day.id;
                return <PressScale key={day.id} onPress={() => setLeaveDayId(day.id)} style={[styles.leaveDayChip, active && styles.leaveDayChipActive]}><Text style={[styles.leaveDayText, active && styles.leaveDayTextActive]}>{day.label}</Text><Text style={[styles.leaveDayDate, active && styles.leaveDayTextActive]}>{day.date}</Text></PressScale>;
              })}
            </ScrollView>
            <View style={styles.leaveTimeGrid}>
              <View style={styles.leaveField}><Text style={styles.leaveFieldLabel}>Từ giờ</Text><TextInput value={leaveStartTime} onChangeText={setLeaveStartTime} placeholder="05:00" keyboardType="numbers-and-punctuation" style={styles.leaveInput} /></View>
              <View style={styles.leaveField}><Text style={styles.leaveFieldLabel}>Đến giờ</Text><TextInput value={leaveEndTime} onChangeText={setLeaveEndTime} placeholder="22:00" keyboardType="numbers-and-punctuation" style={styles.leaveInput} /></View>
            </View>
            <View style={styles.leaveField}><Text style={styles.leaveFieldLabel}>Lý do</Text><TextInput value={leaveReason} onChangeText={setLeaveReason} placeholder="Ví dụ: Khám bệnh, xin nghỉ 09:00-12:00." placeholderTextColor={colors.muted} multiline style={[styles.leaveInput, styles.leaveReasonInput]} /></View>
            <View style={styles.leaveSummary}><Text style={styles.leaveSummaryText}>{leaveDay ? `${leaveDay.fullLabel}, ${leaveDay.fullDate} · ${leaveStartTime} — ${leaveEndTime}` : 'Chọn ngày nghỉ'}</Text></View>
            {!leaveTimeValid ? <Text style={styles.leaveValidationText}>Giờ kết thúc phải sau giờ bắt đầu.</Text> : null}
            {!leaveReasonValid ? <Text style={styles.leaveValidationText}>Nhập lý do tối thiểu 3 ký tự để gửi Admin duyệt.</Text> : null}
            <PressScale disabled={submitting || !leaveValid} onPress={() => void submitLeaveRequest()} style={[styles.modalSave, (!leaveValid || submitting) && styles.modalFinishDisabled]}><Text style={styles.modalCloseText}>{submitting ? 'Đang gửi...' : 'Gửi Admin duyệt'}</Text></PressScale>
            <PressScale disabled={submitting} onPress={() => setLeaveModalOpen(false)} style={[styles.modalClose, submitting && styles.modalFinishDisabled]}><Text style={styles.modalCloseText}>Đóng</Text></PressScale>
            </ScrollView>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function PtClassesScreen({ assignedBookings, classHistory, onBookingCheckIn, onBookingNoShow, onFinishClass, attendancePendingIds, closingClassSessionId }: { assignedBookings: ScheduleBooking[]; classHistory: ClassSessionHistory[]; onBookingCheckIn: (bookingId: string) => void; onBookingNoShow: (bookingId: string) => void; onFinishClass: (bookingIds: string[], note: string) => Promise<boolean>; attendancePendingIds: Set<string>; closingClassSessionId: string | null }) {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [classNote, setClassNote] = useState('');
  const packageMeta = { GROUP_1_5: { label: 'Gói nhóm 1:5', capacity: 5 }, SEMI_PRIVATE_1_2: { label: 'Gói nhóm nhỏ 1:2', capacity: 2 }, PRIVATE_1_1: { label: 'Gói cá nhân 1:1', capacity: 1 } };
  const groupKey = (booking: ScheduleBooking) => booking.classSessionId ?? `${booking.fullDate}-${booking.time}-${booking.packageType}`;
  const assignedGroups = Object.values(assignedBookings.reduce<Record<string, ScheduleBooking[]>>((groups, booking) => { const key = groupKey(booking); groups[key] = [...(groups[key] ?? []), booking]; return groups; }, {}));
  const selectedGroup = assignedGroups.find((group) => groupKey(group[0]) === selectedGroupId);
  const modalClass = selectedGroup ? { time: selectedGroup[0].time, day: selectedGroup[0].day, date: selectedGroup[0].fullDate, packageName: packageMeta[selectedGroup[0].packageType].label, current: selectedGroup.length, capacity: packageMeta[selectedGroup[0].packageType].capacity, status: selectedGroup.some((booking) => booking.rawStatus === 'CHECKED_IN') ? 'Đang diễn ra' : 'Sắp diễn ra' } : null;
  const displayedCustomers = selectedGroup?.map((booking) => ({ id: booking.id, name: booking.customerName, packageName: packageMeta[booking.packageType].label, bookingStatus: booking.rawStatus })) ?? [];
  const statusLabel = (status: string) => ({ ASSIGNED: 'Chờ check-in', CHECKED_IN: 'Đã có mặt', NO_SHOW: 'Không đến' }[status] ?? status);
  const getCustomerStatus = (customer: typeof displayedCustomers[number]) => customer.bookingStatus;
  const unresolvedAttendance = displayedCustomers.some((customer) => !['CHECKED_IN', 'NO_SHOW'].includes(getCustomerStatus(customer)));

  return (
    <>
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <FadeUp>
        <Text style={styles.kicker}>PT · LỚP CỦA TÔI</Text>
        <Text style={styles.title}>Các lớp được phân công.</Text>
      </FadeUp>
      <FadeUp delay={90} style={styles.section}>
        {assignedGroups.length > 0 ? <>
          <Text style={styles.assignmentLabel}>LỚP ĐÃ ĐƯỢC PHÂN CHO BẠN</Text>
          {assignedGroups.map((group) => {
            const item = group[0];
            const groupId = groupKey(item);
            const meta = packageMeta[item.packageType];
            const checkedInCount = group.filter((booking) => booking.rawStatus === 'CHECKED_IN').length;
            const noShowCount = group.filter((booking) => booking.rawStatus === 'NO_SHOW').length;
            return <View key={groupId} style={[styles.classCard, styles.newAssignmentCard]}>
              <View style={styles.classTop}><View><Text style={styles.classTime}>{item.time}</Text><Text style={styles.classDate}>{item.day}, {item.fullDate}</Text></View><View style={styles.capacityBadge}><Text style={styles.capacityText}>{group.length}/{meta.capacity}</Text></View></View>
              <Text style={styles.classPackage}>{meta.label}</Text>
              <View style={styles.classMetaRow}><View style={styles.classStatusDot} /><Text style={styles.classStatusText}>{checkedInCount || noShowCount ? `${checkedInCount} có mặt · ${noShowCount} vắng` : `${group.length} khách · Sẵn sàng check-in`}</Text></View>
              <View style={styles.classMemberPreview}>{group.slice(0, 4).map((booking) => <View key={booking.id} style={styles.classMemberBubble}><Text style={styles.classMemberBubbleText}>{booking.customerName.slice(0, 1)}</Text></View>)}{group.length > 4 ? <Text style={styles.classMemberMore}>+{group.length - 4}</Text> : null}</View>
              <View style={styles.cardActions}><PressScale onPress={() => setSelectedGroupId(groupId)} containerStyle={styles.cardActionContainer} style={styles.darkAction}><Text style={styles.darkActionText}>Quản lý {group.length} khách</Text></PressScale></View>
            </View>;
          })}
        </> : null}
        {assignedGroups.length === 0 ? <View style={styles.classHistoryEmpty}><Text style={styles.classHistoryEmptyText}>Bạn chưa có lớp được phân trong khoảng thời gian này.</Text></View> : null}
        <Text style={[styles.assignmentLabel, styles.historyClassLabel]}>LỊCH SỬ LỚP ĐÃ CHỐT</Text>
        {classHistory.length ? classHistory.map((item) => <View key={item.id} style={styles.classHistoryCard}><View style={styles.classHistoryTop}><View><Text style={styles.classHistoryTime}>{item.time}</Text><Text style={styles.classHistoryDate}>{item.date} · {item.packageName}</Text></View><View style={styles.classHistoryBadge}><Text style={styles.classHistoryBadgeText}>ĐÃ CHỐT</Text></View></View><View style={styles.classHistoryMetrics}><Text style={styles.classHistoryMetric}>{item.attended} có mặt</Text><Text style={styles.classHistoryMetric}>·</Text><Text style={styles.classHistoryMetric}>{item.noShow} vắng</Text></View><Text style={styles.classHistoryNote}>{item.note}</Text></View>) : <View style={styles.classHistoryEmpty}><Text style={styles.classHistoryEmptyText}>Các lớp bạn chốt sẽ được lưu tại đây.</Text></View>}
      </FadeUp>
    </ScrollView>
    <Modal visible={selectedGroupId !== null} transparent animationType="fade" onRequestClose={() => setSelectedGroupId(null)}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={Platform.OS === 'ios' ? 18 : 0} style={styles.keyboardModalAvoider}>
      <View style={styles.modalBackdrop}>
        <View style={styles.classModal}>
          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.classModalContent}>
          <View style={styles.modalHandle} />
          <Text style={styles.modalKicker}>LỚP CỦA TÔI</Text>
          <Text style={styles.modalTitle}>{modalClass?.time}</Text>
          <Text style={styles.modalCopy}>{modalClass?.day}, {modalClass?.date} · {modalClass?.packageName}</Text>
          <View style={styles.modalInfoRow}>
            <Text style={styles.modalInfoLabel}>Sĩ số</Text>
            <Text style={styles.modalInfoValue}>{modalClass?.current}/{modalClass?.capacity} khách</Text>
          </View>
          <View style={styles.modalInfoRow}>
            <Text style={styles.modalInfoLabel}>Trạng thái</Text>
            <Text style={styles.modalInfoValue}>{modalClass?.status}</Text>
          </View>
          <Text style={styles.memberTitle}>Khách trong lớp</Text>
          {selectedGroup ? <Text style={styles.attendanceHint}>Bạn có thể đổi lại trạng thái có mặt hoặc vắng trước khi chốt kết quả lớp.</Text> : null}
          {displayedCustomers.map((customer) => {
            const status = getCustomerStatus(customer);
            return (
              <View key={customer.id} style={styles.memberCard}>
                <View style={styles.memberRow}>
                  <View style={styles.memberAvatar}><Text style={styles.memberAvatarText}>{customer.name.slice(0, 1)}</Text></View>
                  <View style={styles.memberCopy}><Text style={styles.memberName}>{customer.name}</Text><Text style={styles.memberMeta}>{modalClass?.packageName ?? customer.packageName}</Text></View>
                  <Text style={styles.memberStatus}>{statusLabel(status)}</Text>
                </View>
                <View style={styles.memberActions}>
                  <PressScale disabled={attendancePendingIds.has(customer.id)} onPress={() => onBookingCheckIn(customer.id)} containerStyle={styles.memberActionContainer} style={[styles.memberCheckButton, status === 'CHECKED_IN' && styles.memberCheckButtonSelected, attendancePendingIds.has(customer.id) && styles.modalFinishDisabled]}><Text style={[styles.memberCheckText, status === 'CHECKED_IN' && styles.memberActionTextSelected]}>{attendancePendingIds.has(customer.id) ? 'Đang lưu…' : status === 'CHECKED_IN' ? 'Đã có mặt' : 'Có mặt'}</Text></PressScale>
                  <PressScale disabled={attendancePendingIds.has(customer.id)} onPress={() => onBookingNoShow(customer.id)} containerStyle={styles.memberActionContainer} style={[styles.memberNoShowButton, status === 'NO_SHOW' && styles.memberNoShowButtonSelected, attendancePendingIds.has(customer.id) && styles.modalFinishDisabled]}><Text style={[styles.memberNoShowText, status === 'NO_SHOW' && styles.memberActionTextSelected]}>{attendancePendingIds.has(customer.id) ? 'Đang lưu…' : 'Không đến'}</Text></PressScale>
                </View>
              </View>
            );
          })}
          {selectedGroup ? <><View style={styles.classNoteBox}><Text style={styles.classNoteLabel}>GHI CHÚ BUỔI TẬP</Text><TextInput editable={!closingClassSessionId} value={classNote} onChangeText={setClassNote} placeholder="Ví dụ: Tập core nhẹ, khách phản hồi tốt." placeholderTextColor={colors.muted} multiline style={styles.classNoteInput} /></View><PressScale disabled={unresolvedAttendance || Boolean(closingClassSessionId)} onPress={async () => { const note = classNote.trim() || 'PT đã chốt kết quả lớp, không có ghi chú thêm.'; const saved = await onFinishClass(selectedGroup.map((booking) => booking.id), note); if (saved) { setSelectedGroupId(null); setClassNote(''); } }} style={[styles.modalFinish, (unresolvedAttendance || Boolean(closingClassSessionId)) && styles.modalFinishDisabled]}><Text style={styles.modalCloseText}>{closingClassSessionId ? 'Đang chốt lớp…' : unresolvedAttendance ? 'Xử lý đủ khách để chốt lớp' : 'Chốt kết quả lớp'}</Text></PressScale></> : null}
          <PressScale disabled={Boolean(closingClassSessionId)} onPress={() => setSelectedGroupId(null)} style={[styles.modalClose, Boolean(closingClassSessionId) && styles.modalFinishDisabled]}><Text style={styles.modalCloseText}>Đóng</Text></PressScale>
          </ScrollView>
        </View>
      </View>
      </KeyboardAvoidingView>
    </Modal>
    </>
  );
}

export function PtAssessmentScreen({ assessments, onSave }: { assessments: FinalAssessment[]; onSave: (id: string, result: NonNullable<FinalAssessment['final']>) => boolean | Promise<boolean> }) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = assessments.find((assessment) => assessment.id === selectedId);
  const [weight, setWeight] = useState('67');
  const [bodyFat, setBodyFat] = useState('27');
  const [waist, setWaist] = useState('80');
  const [chest, setChest] = useState('88');
  const [hip, setHip] = useState('98');
  const [muscle, setMuscle] = useState('29');
  const [complete, setComplete] = useState(false);
  const [saving, setSaving] = useState(false);
  const awaitingAssessments = assessments.filter((assessment) => assessment.status === 'AWAITING_ASSESSMENT');
  const submittedAssessments = assessments.filter((assessment) => assessment.status === 'SUBMITTED');
  const completedAssessments = assessments.filter((assessment) => assessment.status === 'COMPLETED');
  const heightInMeters = selected?.initial.height ? selected.initial.height / 100 : 0;
  const bmi = weight && heightInMeters ? (Number(weight) / (heightInMeters * heightInMeters)).toFixed(1) : '—';
  const difference = (value: string, start: number, suffix: string) => {
    if (!value) {
      return '—';
    }
    const delta = Number(value || 0) - start;
    return `${delta > 0 ? '+' : ''}${delta.toFixed(1).replace('.0', '')} ${suffix}`;
  };
  const selectAssessment = (assessment: FinalAssessment) => {
    const values = assessment.final ?? assessment.initial;
    setSelectedId(assessment.id);
    setWeight(String(values.weight));
    setBodyFat(String(values.bodyFat));
    setMuscle(String(values.muscle));
    setChest(String(values.chest));
    setWaist(String(values.waist));
    setHip(String(values.hip));
    setComplete(false);
  };

  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <FadeUp>
        <Text style={styles.kicker}>PT · ĐÁNH GIÁ CUỐI GÓI</Text>
        <Text style={styles.title}>{selected ? `Đo lại sau ${selected.totalSessions} buổi.` : 'Khách chờ đo cuối gói.'}</Text>
        <Text style={styles.subtitle}>{selected ? 'Nhập số đo hiện tại để hệ thống tự so sánh với đầu gói.' : 'Chọn một khách đã hoàn thành đủ số buổi để thực hiện phiếu đo cuối gói.'}</Text>
      </FadeUp>
      {!selected ? <FadeUp delay={80} style={styles.section}>
        <View style={styles.assessmentSectionHeader}><Text style={styles.assessmentHeading}>Chờ đánh giá</Text><View style={styles.assessmentCountBadge}><Text style={styles.assessmentCountText}>{awaitingAssessments.length}</Text></View></View>
        {awaitingAssessments.map((assessment) => (
          <PressScale key={assessment.id} onPress={() => selectAssessment(assessment)} style={styles.assessmentListItem}>
            <View style={styles.avatarSmall}><Text style={styles.avatarSmallText}>{assessment.initials}</Text></View>
            <View style={styles.assessmentListCopy}><Text style={styles.customerName}>{assessment.customerName}</Text><Text style={styles.customerPackage}>{assessment.packageName} · {assessment.totalSessions}/{assessment.totalSessions} buổi</Text></View>
            <View style={styles.assessmentStart}><Text style={styles.assessmentStartText}>ĐO LẠI</Text><Text style={styles.assessmentListArrow}>›</Text></View>
          </PressScale>
        ))}
        {!awaitingAssessments.length ? <View style={styles.assessmentEmpty}><View style={styles.assessmentEmptyIcon}><Text style={styles.assessmentEmptyIconText}>✓</Text></View><View style={styles.assessmentEmptyCopy}><Text style={styles.assessmentEmptyTitle}>Chưa có khách cần đo lại</Text><Text style={styles.assessmentEmptyText}>Khi khách hoàn thành đủ số buổi của gói, phiếu đo cuối gói sẽ xuất hiện ở đây.</Text></View></View> : null}
        {submittedAssessments.length ? <><View style={[styles.assessmentHistoryHeader, awaitingAssessments.length > 0 && styles.assessmentHistoryHeaderSpaced]}><Text style={styles.assessmentHeading}>Chờ Admin duyệt</Text><Text style={styles.assessmentHistoryCount}>{submittedAssessments.length} hồ sơ</Text></View>
        {submittedAssessments.map((assessment) => <View key={assessment.id} style={styles.assessmentHistoryItem}><View style={styles.assessmentHistoryTop}><View style={styles.assessmentHistoryAvatar}><Text style={styles.assessmentHistoryAvatarText}>{assessment.initials}</Text></View><View style={styles.assessmentHistoryCopy}><Text style={styles.assessmentHistoryName}>{assessment.customerName}</Text><Text style={styles.assessmentHistoryMeta}>{assessment.packageName} · Gửi {assessment.completedAt}</Text></View><View style={styles.assessmentSavedBadge}><Text style={styles.assessmentSavedBadgeText}>CHỜ DUYỆT</Text></View></View></View>)}</> : null}
        <View style={[styles.assessmentHistoryHeader, (awaitingAssessments.length > 0 || submittedAssessments.length > 0) && styles.assessmentHistoryHeaderSpaced]}><Text style={styles.assessmentHeading}>Đã hoàn tất</Text><Text style={styles.assessmentHistoryCount}>{completedAssessments.length} hồ sơ</Text></View>
        {completedAssessments.map((assessment) => <View key={assessment.id} style={styles.assessmentHistoryItem}><View style={styles.assessmentHistoryTop}><View style={styles.assessmentHistoryAvatar}><Text style={styles.assessmentHistoryAvatarText}>{assessment.initials}</Text></View><View style={styles.assessmentHistoryCopy}><Text style={styles.assessmentHistoryName}>{assessment.customerName}</Text><Text style={styles.assessmentHistoryMeta}>{assessment.packageName} · Đo ngày {assessment.completedAt}</Text></View><View style={styles.assessmentSavedBadge}><Text style={styles.assessmentSavedBadgeText}>ĐÃ LƯU</Text></View></View>{assessment.final ? <View style={styles.assessmentQuickResults}><Text style={styles.assessmentQuickResult}>{assessment.initial.weight - assessment.final.weight > 0 ? `−${(assessment.initial.weight - assessment.final.weight).toFixed(1).replace('.0', '')} kg` : '—'} cân nặng</Text><Text style={styles.assessmentQuickResult}>{assessment.initial.waist - assessment.final.waist > 0 ? `−${(assessment.initial.waist - assessment.final.waist).toFixed(1).replace('.0', '')} cm` : '—'} vòng eo</Text></View> : null}</View>)}
      </FadeUp> : <>
      <FadeUp delay={80} style={styles.assessmentProfile}>
        <View style={styles.avatarSmall}><Text style={styles.avatarSmallText}>{selected.initials}</Text></View>
        <View><Text style={styles.customerName}>{selected.customerName}</Text><Text style={styles.customerPackage}>{selected.packageName} · {selected.totalSessions}/{selected.totalSessions} buổi</Text></View>
        <View style={styles.readyBadge}><Text style={styles.readyBadgeText}>SẴN SÀNG</Text></View>
      </FadeUp>
      <FadeUp delay={140} style={styles.assessmentCard}>
        <Text style={styles.assessmentHeading}>Phiếu đo cuối gói</Text>
        <View style={styles.measurementOverview}>
          <View><Text style={styles.measurementOverviewLabel}>CHIỀU CAO</Text><Text style={styles.measurementOverviewValue}>{selected.initial.height} cm</Text></View>
          <View style={styles.measurementOverviewDivider} />
          <View><Text style={styles.measurementOverviewLabel}>BMI HIỆN TẠI</Text><Text style={styles.measurementOverviewValue}>{bmi}</Text></View>
          <Text style={styles.measurementOverviewCaption}>Tự tính từ cân nặng</Text>
        </View>
        <Text style={styles.assessmentSubheading}>Thành phần cơ thể</Text>
        <View style={styles.measurementFormRow}>
          <View style={styles.measurementLabelBlock}><Text style={styles.assessmentLabel}>Cân nặng</Text><Text style={styles.measurementStart}>Đầu gói: {selected.initial.weight} kg</Text></View>
          <TextInput value={weight} onChangeText={setWeight} keyboardType="decimal-pad" style={styles.measurementInput} /><Text style={styles.measurementUnit}>kg</Text>
        </View>
        <View style={styles.measurementFormRow}>
          <View style={styles.measurementLabelBlock}><Text style={styles.assessmentLabel}>Phần trăm mỡ</Text><Text style={styles.measurementStart}>Đầu gói: {selected.initial.bodyFat}%</Text></View>
          <TextInput value={bodyFat} onChangeText={setBodyFat} keyboardType="decimal-pad" style={styles.measurementInput} /><Text style={styles.measurementUnit}>%</Text>
        </View>
        <View style={styles.measurementFormRow}>
          <View style={styles.measurementLabelBlock}><Text style={styles.assessmentLabel}>Khối lượng cơ</Text><Text style={styles.measurementStart}>Đầu gói: {selected.initial.muscle} kg</Text></View>
          <TextInput value={muscle} onChangeText={setMuscle} keyboardType="decimal-pad" style={styles.measurementInput} /><Text style={styles.measurementUnit}>kg</Text>
        </View>
        <Text style={styles.assessmentSubheading}>Số đo 3 vòng</Text>
        <View style={styles.measurementFormRow}>
          <View style={styles.measurementLabelBlock}><Text style={styles.assessmentLabel}>Vòng ngực</Text><Text style={styles.measurementStart}>Đầu gói: {selected.initial.chest} cm</Text></View>
          <TextInput value={chest} onChangeText={setChest} keyboardType="decimal-pad" style={styles.measurementInput} /><Text style={styles.measurementUnit}>cm</Text>
        </View>
        <View style={styles.measurementFormRow}>
          <View style={styles.measurementLabelBlock}><Text style={styles.assessmentLabel}>Vòng eo</Text><Text style={styles.measurementStart}>Đầu gói: {selected.initial.waist} cm</Text></View>
          <TextInput value={waist} onChangeText={setWaist} keyboardType="decimal-pad" style={styles.measurementInput} /><Text style={styles.measurementUnit}>cm</Text>
        </View>
        <View style={styles.measurementFormRow}>
          <View style={styles.measurementLabelBlock}><Text style={styles.assessmentLabel}>Vòng mông</Text><Text style={styles.measurementStart}>Đầu gói: {selected.initial.hip} cm</Text></View>
          <TextInput value={hip} onChangeText={setHip} keyboardType="decimal-pad" style={styles.measurementInput} /><Text style={styles.measurementUnit}>cm</Text>
        </View>
      </FadeUp>
      <FadeUp delay={190} style={styles.section}>
        <Text style={styles.assessmentHeading}>Kết quả tự động</Text>
        <View style={styles.resultCard}>
          <View style={styles.assessmentRow}><Text style={styles.assessmentLabel}>Cân nặng</Text><Text style={styles.assessmentMeasure}>{selected.initial.weight} → {weight || '—'} kg</Text><Text style={styles.assessmentDelta}>{difference(weight, selected.initial.weight, 'kg')}</Text></View>
          <View style={styles.assessmentRow}><Text style={styles.assessmentLabel}>Mỡ cơ thể</Text><Text style={styles.assessmentMeasure}>{selected.initial.bodyFat} → {bodyFat || '—'}%</Text><Text style={styles.assessmentDelta}>{difference(bodyFat, selected.initial.bodyFat, '%')}</Text></View>
          <View style={styles.assessmentRow}><Text style={styles.assessmentLabel}>Khối lượng cơ</Text><Text style={styles.assessmentMeasure}>{selected.initial.muscle} → {muscle || '—'} kg</Text><Text style={styles.assessmentDelta}>{difference(muscle, selected.initial.muscle, 'kg')}</Text></View>
          <View style={styles.assessmentRow}><Text style={styles.assessmentLabel}>Vòng ngực</Text><Text style={styles.assessmentMeasure}>{selected.initial.chest} → {chest || '—'} cm</Text><Text style={styles.assessmentDelta}>{difference(chest, selected.initial.chest, 'cm')}</Text></View>
          <View style={styles.assessmentRow}><Text style={styles.assessmentLabel}>Vòng eo</Text><Text style={styles.assessmentMeasure}>{selected.initial.waist} → {waist || '—'} cm</Text><Text style={styles.assessmentDelta}>{difference(waist, selected.initial.waist, 'cm')}</Text></View>
          <View style={styles.assessmentRow}><Text style={styles.assessmentLabel}>Vòng mông</Text><Text style={styles.assessmentMeasure}>{selected.initial.hip} → {hip || '—'} cm</Text><Text style={styles.assessmentDelta}>{difference(hip, selected.initial.hip, 'cm')}</Text></View>
        </View>
        <PressScale disabled={saving || complete} onPress={async () => { setSaving(true); const saved = await onSave(selected.id, { weight: Number(weight), bodyFat: Number(bodyFat), muscle: Number(muscle), chest: Number(chest), waist: Number(waist), hip: Number(hip) }); setSaving(false); if (saved) setComplete(true); }} style={[styles.modalSave, complete && styles.assessmentDone]}><Text style={styles.modalCloseText}>{saving ? 'Đang lưu…' : complete ? 'Đã lưu kết quả cuối gói' : 'Lưu kết quả cuối gói'}</Text></PressScale>
        <PressScale onPress={() => { setSelectedId(null); setComplete(false); }} style={styles.assessmentBackButton}><Text style={styles.assessmentBackButtonText}>Quay lại danh sách khách</Text></PressScale>
      </FadeUp>
      </>}
    </ScrollView>
  );
}

export function PtAccountScreen({ profile, employmentType, employmentRequest, employmentChangePending, onRequestEmploymentChange, onSwitchRole, onLogoutAll }: { profile?: BackendCoach | null; employmentType: PtEmploymentType; employmentRequest: PtEmploymentChangeRequest | null; employmentChangePending: boolean; onRequestEmploymentChange: (type: PtEmploymentType) => Promise<void>; onSwitchRole: () => void; onLogoutAll: () => void }) {
  const [draftEmploymentType, setDraftEmploymentType] = useState<PtEmploymentType>(employmentType);
  const hasPendingEmploymentRequest = employmentRequest?.status === 'PENDING';
  const requestedEmploymentLabel = employmentRequest?.target === 'FULL_TIME' ? 'Full-time' : 'Part-time';
  const profileName = profile?.fullName ?? 'Huấn luyện viên';
  const initials = profileName.split(/\s+/).filter(Boolean).slice(-2).map((part) => part[0]).join('').toUpperCase();
  const displayPhone = profile?.phone?.replace(/(\d{3})(\d{3})(\d{4})/, '$1 $2 $3') ?? 'Chưa cập nhật';
  useEffect(() => setDraftEmploymentType(employmentType), [employmentType]);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <FadeUp>
        <Text style={styles.kicker}>PT · TÀI KHOẢN</Text>
        <View style={styles.ptProfile}>
          <View style={styles.profileHalo} />
          <View style={styles.ptProfileTop}><View style={styles.avatar}><Text style={styles.avatarText}>{initials}</Text></View><View style={styles.ptPresence}><View style={styles.ptPresenceDot} /><Text style={styles.ptPresenceText}>{profile?.status === 'INACTIVE' ? 'TẠM KHÓA' : 'ĐANG HOẠT ĐỘNG'}</Text></View></View>
          <Text style={styles.ptName}>{profileName}</Text>
          <Text style={styles.ptMeta}>Huấn luyện viên · {employmentType === 'FULL_TIME' ? 'Toàn thời gian' : 'Bán thời gian'}</Text>
          <View style={styles.ptProfileDivider} />
          <View style={styles.ptProfileDetails}><Text style={styles.ptProfileDetail}>{displayPhone}</Text><Text style={styles.ptProfileDetail}>{profile ? `ID ${profile.id.slice(0, 8)}` : 'Women Gym'}</Text></View>
        </View>
      </FadeUp>
      <FadeUp delay={70} style={styles.section}>
        <Text style={styles.accountSectionLabel}>HÌNH THỨC LÀM VIỆC</Text>
        <View style={styles.employmentSwitch}>
          <PressScale disabled={hasPendingEmploymentRequest} onPress={() => setDraftEmploymentType('FULL_TIME')} containerStyle={styles.employmentOptionContainer} style={[styles.employmentOption, draftEmploymentType === 'FULL_TIME' && styles.employmentOptionActive, hasPendingEmploymentRequest && styles.employmentOptionDisabled]}>
            <Text style={[styles.employmentTitle, draftEmploymentType === 'FULL_TIME' && styles.employmentTitleActive]}>Full-time</Text>
            <Text style={[styles.employmentDescription, draftEmploymentType === 'FULL_TIME' && styles.employmentDescriptionActive]}>Ca cố định</Text>
          </PressScale>
          <PressScale disabled={hasPendingEmploymentRequest} onPress={() => setDraftEmploymentType('PART_TIME')} containerStyle={styles.employmentOptionContainer} style={[styles.employmentOption, draftEmploymentType === 'PART_TIME' && styles.employmentOptionActive, hasPendingEmploymentRequest && styles.employmentOptionDisabled]}>
            <Text style={[styles.employmentTitle, draftEmploymentType === 'PART_TIME' && styles.employmentTitleActive]}>Part-time</Text>
            <Text style={[styles.employmentDescription, draftEmploymentType === 'PART_TIME' && styles.employmentDescriptionActive]}>Tự chọn ca</Text>
          </PressScale>
        </View>
        {hasPendingEmploymentRequest ? <View style={styles.employmentPending}><View style={styles.employmentPendingDot} /><View style={styles.employmentPendingCopy}><Text style={styles.employmentPendingTitle}>Đã gửi yêu cầu chuyển sang {requestedEmploymentLabel}</Text><Text style={styles.employmentPendingText}>Chờ admin xét duyệt. Loại PT hiện tại vẫn là {employmentType === 'FULL_TIME' ? 'Full-time' : 'Part-time'}.</Text></View></View> : <><Text style={styles.employmentHelper}>{draftEmploymentType === 'FULL_TIME' ? 'Full-time có ca cố định. Mọi thay đổi lịch hoặc loại PT đều cần admin phê duyệt.' : 'Part-time tự đăng ký ca có thể làm. Việc chuyển loại PT cần admin duyệt trước khi áp dụng.'}</Text>{draftEmploymentType !== employmentType ? <PressScale disabled={employmentChangePending} onPress={() => onRequestEmploymentChange(draftEmploymentType)} style={[styles.requestEmploymentButton, employmentChangePending && styles.modalFinishDisabled]}><Text style={styles.requestEmploymentButtonText}>{employmentChangePending ? 'Đang gửi yêu cầu…' : 'Gửi yêu cầu đổi loại PT'}</Text>{!employmentChangePending ? <Text style={styles.requestEmploymentButtonArrow}>→</Text> : null}</PressScale> : null}</>}
      </FadeUp>
      <FadeUp delay={130} style={styles.section}>
        <Text style={styles.accountSectionLabel}>TỔNG QUAN CÔNG VIỆC</Text>
        <View style={styles.ptStatsGrid}><View style={styles.ptStatCard}><Text style={styles.ptStatValue}>3</Text><Text style={styles.ptStatLabel}>ca hôm nay</Text><Text style={styles.ptStatCaption}>7 khách được phân</Text></View><View style={[styles.ptStatCard, styles.ptStatCardWarm]}><Text style={[styles.ptStatValue, styles.ptStatValueBerry]}>{employmentType === 'FULL_TIME' ? '2' : '4'}</Text><Text style={styles.ptStatLabel}>{employmentType === 'FULL_TIME' ? 'khối ca cố định' : 'ca tuần sau'}</Text><Text style={styles.ptStatCaption}>{employmentType === 'FULL_TIME' ? 'theo lịch hợp đồng' : 'đang chờ duyệt'}</Text></View></View>
      </FadeUp>
      <FadeUp delay={190} style={styles.workSummary}>
        <View style={styles.workSummaryIcon}><Text style={styles.workSummaryIconText}>✓</Text></View><View style={styles.workSummaryCopy}><Text style={styles.workSummaryTitle}>{employmentType === 'FULL_TIME' ? 'Lịch cố định đang hiệu lực' : 'Lịch làm việc đã được gửi'}</Text><Text style={styles.workSummaryText}>{employmentType === 'FULL_TIME' ? 'Bạn có thể gửi yêu cầu đổi hoặc nghỉ ca trong màn Đăng ký.' : 'Bạn vẫn có thể chỉnh sửa các ca trước khi quản lý duyệt.'}</Text></View>
      </FadeUp>
      <FadeUp delay={250}>
        <PressScale onPress={onSwitchRole} style={styles.switchRoleAction}>
          <Text style={styles.switchRoleText}>Chuyển sang giao diện khách hàng</Text><Text style={styles.switchRoleArrow}>→</Text>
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
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 120,
  },
  keyboardAwareContent: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 240,
  },
  screenKeyboardAvoider: {
    flex: 1,
  },
  kicker: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.6,
    marginBottom: 10,
  },
  title: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 28,
    lineHeight: 33,
    letterSpacing: 0,
    maxWidth: 330,
  },
  subtitle: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    marginTop: 8,
  },
  statusCard: {
    marginTop: 22,
    borderRadius: radii.lg,
    backgroundColor: colors.ink,
    padding: 18,
  },
  statusLabel: {
    color: 'rgba(255,255,255,0.58)',
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  statusValue: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 26,
    marginTop: 4,
  },
  statusCaption: {
    color: 'rgba(255,255,255,0.58)',
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
  },
  adminReviewNotice: {
    marginTop: 12,
    flexDirection: 'row',
    gap: 10,
    borderRadius: 16,
    backgroundColor: colors.coralSoft,
    padding: 13,
  },
  adminReviewIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminReviewIconText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  adminReviewCopy: {
    flex: 1,
  },
  adminReviewTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  adminReviewText: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  daysRow: {
    gap: 9,
    paddingRight: 20,
    marginTop: 22,
  },
  dayChip: {
    width: 54,
    height: 72,
    borderRadius: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipActive: {
    backgroundColor: colors.berry,
    borderColor: colors.berry,
  },
  dayText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  dayDate: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 18,
    marginTop: 4,
  },
  dayTextActive: {
    color: colors.white,
  },
  section: {
    marginTop: 22,
  },
  slotRow: {
    minHeight: 72,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  slotRowActive: {
    backgroundColor: colors.berry,
    borderColor: colors.berry,
  },
  slotTime: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  slotTimeActive: {
    color: colors.white,
  },
  slotMeta: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
  },
  slotMetaActive: {
    color: 'rgba(255,255,255,0.68)',
  },
  fixedShiftRow: {
    minHeight: 82,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
  },
  fixedShiftIcon: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fixedShiftIconEvening: {
    backgroundColor: colors.berrySoft,
  },
  fixedShiftIconText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 14,
  },
  fixedShiftCopy: {
    flex: 1,
    marginLeft: 12,
  },
  fixedShiftTime: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 16,
  },
  fixedShiftMeta: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
  },
  fixedShiftLabel: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 0.7,
  },
  fixedShiftHint: {
    borderRadius: 14,
    backgroundColor: colors.berrySoft,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 2,
  },
  fixedShiftHintText: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
  },
  approvedScheduleHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: -2,
    marginBottom: 10,
  },
  approvedScheduleDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.success,
  },
  approvedScheduleText: {
    color: colors.success,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  checkBox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxActive: {
    backgroundColor: colors.white,
    borderColor: colors.white,
  },
  checkText: {
    color: colors.berry,
    fontFamily: fonts.bold,
  },
  stickyAction: {
    marginTop: 8,
  },
  fullWidthAction: {
    alignSelf: 'stretch',
  },
  primaryAction: {
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.berry,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  submittedAction: {
    backgroundColor: colors.success,
  },
  submittedNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 16,
    padding: 13,
    backgroundColor: colors.successSoft,
    marginBottom: 10,
  },
  submittedCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submittedCheckText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  submittedTitle: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  submittedText: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 2,
  },
  leaveTrackCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    padding: 13,
    marginBottom: 10,
  },
  leaveTrackTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  leaveTrackTime: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  leaveTrackReason: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  leaveStatusBadge: {
    borderRadius: 999,
    backgroundColor: colors.berrySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  leaveStatusApproved: {
    backgroundColor: colors.successSoft,
  },
  leaveStatusRejected: {
    backgroundColor: colors.coralSoft,
  },
  leaveStatusText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
  },
  leaveReviewText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 10,
    lineHeight: 15,
    marginTop: 8,
  },
  leaveModal: {
    width: '90%',
    maxHeight: '86%',
    borderRadius: 24,
    backgroundColor: colors.canvas,
    overflow: 'hidden',
  },
  leaveModalContent: {
    padding: 18,
    paddingBottom: 150,
  },
  leaveModalTitle: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 24,
    marginTop: 8,
  },
  leaveModalCopy: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  leaveDayRow: {
    gap: 8,
    paddingVertical: 14,
  },
  leaveDayChip: {
    width: 48,
    height: 62,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveDayChipActive: {
    backgroundColor: colors.berry,
    borderColor: colors.berry,
  },
  leaveDayText: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 10,
  },
  leaveDayDate: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 16,
    marginTop: 3,
  },
  leaveDayTextActive: {
    color: colors.white,
  },
  leaveTimeGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  leaveField: {
    flex: 1,
    marginBottom: 10,
  },
  leaveFieldLabel: {
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 0.8,
    marginBottom: 6,
  },
  leaveInput: {
    minHeight: 48,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    paddingHorizontal: 13,
  },
  leaveReasonInput: {
    minHeight: 86,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  leaveSummary: {
    borderRadius: 14,
    backgroundColor: colors.berrySoft,
    padding: 12,
    marginBottom: 10,
  },
  leaveSummaryText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 12,
  },
  leaveValidationText: {
    color: colors.coral,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 8,
  },
  classCard: {
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E8D9D5',
    backgroundColor: '#FFFCFB',
    padding: 20,
    marginBottom: 14,
  },
  newAssignmentCard: {
    borderColor: '#E8C9D5',
    backgroundColor: '#FFF7F9',
  },
  assignmentLabel: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 10,
    marginTop: 4,
  },
  classTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  classTime: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 22,
    letterSpacing: 0,
  },
  classDate: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 4,
  },
  capacityBadge: {
    borderRadius: 15,
    backgroundColor: colors.coralSoft,
    paddingHorizontal: 13,
    height: 36,
    justifyContent: 'center',
  },
  capacityText: {
    color: '#B34E42',
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  classPackage: {
    color: '#5D4E53',
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginTop: 16,
  },
  classMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    marginTop: 8,
  },
  classStatusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#4C8B6D',
  },
  classStatusText: {
    color: '#3E7B5F',
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  classMemberPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 14,
  },
  classMemberBubble: {
    width: 27,
    height: 27,
    borderRadius: 10,
    backgroundColor: colors.berrySoft,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -5,
  },
  classMemberBubbleText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
  },
  classMemberMore: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    marginLeft: 10,
  },
  historyClassLabel: {
    marginTop: 20,
  },
  classHistoryCard: {
    borderRadius: 18,
    backgroundColor: colors.surfaceWarm,
    padding: 15,
    marginBottom: 10,
  },
  classHistoryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
  },
  classHistoryTime: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  classHistoryDate: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 3,
  },
  classHistoryBadge: {
    borderRadius: 999,
    backgroundColor: colors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  classHistoryBadgeText: {
    color: colors.success,
    fontFamily: fonts.bold,
    fontSize: 8,
  },
  classHistoryMetrics: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
  },
  classHistoryMetric: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  classHistoryNote: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  classHistoryEmpty: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
  },
  classHistoryEmptyText: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  cardActionContainer: {
    flex: 1,
  },
  secondaryAction: {
    width: '100%',
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  darkAction: {
    width: '100%',
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.berry,
    borderWidth: 1,
    borderColor: colors.berryDeep,
    alignItems: 'center',
    justifyContent: 'center',
  },
  darkActionText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  customerCard: {
    borderRadius: 20,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    marginBottom: 12,
  },
  customerTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarSmall: {
    width: 50,
    height: 50,
    borderRadius: 18,
    backgroundColor: colors.berrySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarSmallText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 16,
  },
  customerCopy: {
    flex: 1,
    marginLeft: 12,
    paddingRight: 8,
  },
  customerName: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 18,
  },
  customerPackage: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    marginTop: 3,
  },
  customerStatusPill: {
    borderRadius: 999,
    backgroundColor: colors.berrySoft,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  customerStatus: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 8,
  },
  customerNote: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 14,
  },
  customerActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  miniButton: {
    flexGrow: 1,
    minWidth: '31%',
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniButtonText: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  miniButtonDark: {
    flexGrow: 1,
    minWidth: '31%',
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniButtonDarkText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  miniButtonSoft: {
    flexGrow: 1,
    minWidth: '31%',
    height: 42,
    borderRadius: 13,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniButtonSoftText: {
    color: '#A54A3B',
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  measureButton: {
    marginTop: 10,
    height: 46,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  measureButtonText: {
    color: colors.muted,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  ptProfile: {
    borderRadius: 22,
    backgroundColor: colors.ink,
    paddingVertical: 22,
    paddingHorizontal: 22,
    overflow: 'hidden',
  },
  profileHalo: {
    position: 'absolute',
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: colors.berryDeep,
    opacity: 0.6,
    top: -94,
    right: -56,
  },
  ptProfileTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 21,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 19,
  },
  ptPresence: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.10)',
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  ptPresenceDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.coral,
  },
  ptPresenceText: {
    color: 'rgba(255,255,255,0.72)',
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 0.7,
  },
  ptName: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 25,
    marginTop: 16,
  },
  ptMeta: {
    color: 'rgba(255,255,255,0.58)',
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 4,
  },
  ptProfileDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.12)',
    marginTop: 18,
  },
  ptProfileDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  ptProfileDetail: {
    color: 'rgba(255,255,255,0.55)',
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  accountSectionLabel: {
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.2,
    marginBottom: 10,
  },
  employmentSwitch: {
    flexDirection: 'row',
    gap: 10,
  },
  employmentOptionContainer: {
    flex: 1,
  },
  employmentOption: {
    width: '100%',
    minHeight: 76,
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 13,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    justifyContent: 'center',
  },
  employmentOptionActive: {
    backgroundColor: colors.berry,
    borderColor: colors.berry,
  },
  employmentOptionDisabled: {
    opacity: 0.62,
  },
  employmentTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 15,
  },
  employmentTitleActive: {
    color: colors.white,
  },
  employmentDescription: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 4,
  },
  employmentDescriptionActive: {
    color: 'rgba(255,255,255,0.7)',
  },
  employmentHelper: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 11,
  },
  requestEmploymentButton: {
    height: 46,
    marginTop: 14,
    borderRadius: 15,
    backgroundColor: colors.ink,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  requestEmploymentButtonText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  requestEmploymentButtonArrow: {
    color: colors.coral,
    fontFamily: fonts.bold,
    fontSize: 18,
  },
  employmentPending: {
    marginTop: 13,
    borderRadius: 16,
    backgroundColor: colors.coralSoft,
    padding: 13,
    flexDirection: 'row',
    gap: 9,
  },
  employmentPendingDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.coral,
    marginTop: 5,
  },
  employmentPendingCopy: {
    flex: 1,
  },
  employmentPendingTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  employmentPendingText: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  ptStatsGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  ptStatCard: {
    flex: 1,
    minHeight: 126,
    borderRadius: 19,
    padding: 16,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  ptStatCardWarm: {
    backgroundColor: colors.berrySoft,
    borderColor: colors.berrySoft,
  },
  ptStatValue: {
    color: colors.ink,
    fontFamily: fonts.bold,
    fontSize: 30,
  },
  ptStatValueBerry: {
    color: colors.berry,
  },
  ptStatLabel: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 13,
    marginTop: 2,
  },
  ptStatCaption: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 8,
  },
  workSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 15,
    borderRadius: 18,
    backgroundColor: colors.successSoft,
    marginTop: 16,
  },
  workSummaryIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  workSummaryIconText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  workSummaryCopy: {
    flex: 1,
  },
  workSummaryTitle: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  workSummaryText: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 2,
  },
  switchRoleAction: {
    height: 54,
    borderRadius: 17,
    paddingHorizontal: 18,
    backgroundColor: colors.berry,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchRoleText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  switchRoleArrow: {
    color: colors.white,
    fontFamily: fonts.medium,
    fontSize: 19,
  },
  logoutButton: {
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  logoutText: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(33,25,28,0.58)',
    padding: 12,
  },
  keyboardModalAvoider: {
    flex: 1,
  },
  classModal: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 26,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  classModalContent: {
    padding: 22,
    paddingBottom: 150,
  },
  modalHandle: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.line,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalKicker: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
    letterSpacing: 1.4,
  },
  modalTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 25,
    letterSpacing: -0.35,
    marginTop: 8,
  },
  modalCopy: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
  },
  modalInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 50,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  modalInfoLabel: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 13,
  },
  modalInfoValue: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  memberTitle: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 16,
    marginTop: 18,
    marginBottom: 9,
  },
  attendanceHint: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: -4,
    marginBottom: 5,
  },
  memberRow: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
  },
  memberCard: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingVertical: 10,
  },
  memberAvatar: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.berrySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberAvatarText: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  memberCopy: {
    flex: 1,
    marginLeft: 10,
  },
  memberName: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  memberMeta: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 2,
  },
  memberStatus: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 9,
  },
  memberActions: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 10,
  },
  memberActionContainer: {
    flex: 1,
  },
  memberCheckButton: {
    width: '100%',
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberCheckButtonSelected: {
    backgroundColor: colors.success,
  },
  memberCheckText: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  memberNoShowButton: {
    width: '100%',
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.coralSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  memberNoShowButtonSelected: {
    backgroundColor: colors.coral,
  },
  memberActionTextSelected: {
    color: colors.white,
  },
  memberNoShowText: {
    color: '#A54A3B',
    fontFamily: fonts.semiBold,
    fontSize: 11,
  },
  memberActionDone: {
    opacity: 0.48,
  },
  modalFinish: {
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.berry,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  modalFinishDisabled: {
    backgroundColor: colors.muted,
  },
  classNoteBox: {
    borderRadius: 16,
    backgroundColor: colors.surfaceWarm,
    padding: 13,
    marginTop: 16,
  },
  classNoteLabel: {
    color: colors.muted,
    fontFamily: fonts.bold,
    fontSize: 9,
    letterSpacing: 0.9,
  },
  classNoteInput: {
    minHeight: 52,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 18,
    padding: 0,
    marginTop: 7,
    textAlignVertical: 'top',
  },
  modalClose: {
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  modalCloseText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 14,
  },
  noteInput: {
    minHeight: 84,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.ink,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    padding: 13,
    textAlignVertical: 'top',
    marginTop: 18,
  },
  measureGrid: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  measureMetric: {
    flex: 1,
    borderRadius: 15,
    backgroundColor: colors.surfaceWarm,
    padding: 13,
  },
  measureLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  measureValue: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 16,
    marginTop: 4,
  },
  modalSave: {
    height: 50,
    borderRadius: 16,
    backgroundColor: colors.berry,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  assessmentBackButton: {
    height: 44,
    marginTop: 9,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assessmentBackButtonText: {
    color: colors.inkSoft,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  assessmentProfile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    marginTop: 22,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
  },
  assessmentListItem: {
    minHeight: 78,
    borderRadius: 18,
    padding: 14,
    marginBottom: 10,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
  },
  assessmentSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  assessmentCountBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.berrySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  assessmentCountText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 10,
  },
  assessmentListCopy: {
    flex: 1,
    marginLeft: 11,
  },
  assessmentListArrow: {
    color: colors.berry,
    fontFamily: fonts.medium,
    fontSize: 28,
    lineHeight: 28,
  },
  assessmentStart: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  assessmentStartText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 8,
    letterSpacing: 0.6,
  },
  assessmentEmpty: {
    borderRadius: 19,
    backgroundColor: colors.successSoft,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 24,
  },
  assessmentEmptyIcon: {
    width: 34,
    height: 34,
    borderRadius: 12,
    backgroundColor: colors.success,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assessmentEmptyIconText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 15,
  },
  assessmentEmptyCopy: {
    flex: 1,
  },
  assessmentEmptyTitle: {
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  assessmentEmptyText: {
    color: colors.inkSoft,
    fontFamily: fonts.regular,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 3,
  },
  assessmentHistoryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  assessmentHistoryHeaderSpaced: {
    marginTop: 16,
  },
  assessmentHistoryCount: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 11,
    marginBottom: 8,
  },
  assessmentHistoryItem: {
    padding: 15,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
  },
  assessmentHistoryTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  assessmentHistoryAvatar: {
    width: 38,
    height: 38,
    borderRadius: 14,
    backgroundColor: colors.berrySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assessmentHistoryAvatarText: {
    color: colors.berry,
    fontFamily: fonts.bold,
    fontSize: 13,
  },
  assessmentHistoryCopy: {
    flex: 1,
    marginLeft: 10,
  },
  assessmentHistoryName: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 13,
  },
  assessmentHistoryMeta: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 2,
  },
  assessmentSavedBadge: {
    borderRadius: 999,
    backgroundColor: colors.successSoft,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  assessmentSavedBadgeText: {
    color: colors.success,
    fontFamily: fonts.bold,
    fontSize: 8,
  },
  assessmentQuickResults: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 13,
  },
  assessmentQuickResult: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 11,
    borderRadius: 999,
    backgroundColor: colors.berrySoft,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  readyBadge: {
    marginLeft: 'auto',
    backgroundColor: colors.successSoft,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 6,
  },
  readyBadgeText: {
    color: colors.success,
    fontFamily: fonts.bold,
    fontSize: 8,
  },
  assessmentCard: {
    marginTop: 14,
    borderRadius: 20,
    padding: 18,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
  },
  assessmentHeading: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 17,
    marginBottom: 8,
  },
  assessmentSubheading: {
    color: colors.berry,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    letterSpacing: 0.3,
    marginTop: 14,
    marginBottom: 2,
  },
  measurementOverview: {
    minHeight: 62,
    borderRadius: 14,
    backgroundColor: colors.surfaceWarm,
    paddingHorizontal: 13,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  measurementOverviewLabel: {
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 9,
    letterSpacing: 0.6,
  },
  measurementOverviewValue: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 16,
    marginTop: 3,
  },
  measurementOverviewDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.line,
  },
  measurementOverviewCaption: {
    flex: 1,
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 10,
    textAlign: 'right',
  },
  assessmentRow: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  measurementFormRow: {
    minHeight: 66,
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  measurementLabelBlock: {
    flex: 1,
  },
  measurementStart: {
    color: colors.muted,
    fontFamily: fonts.regular,
    fontSize: 11,
    marginTop: 3,
  },
  measurementInput: {
    width: 54,
    height: 38,
    borderRadius: 11,
    backgroundColor: colors.surfaceWarm,
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    textAlign: 'center',
    paddingHorizontal: 4,
  },
  measurementUnit: {
    width: 27,
    color: colors.muted,
    fontFamily: fonts.medium,
    fontSize: 12,
    marginLeft: 6,
  },
  assessmentLabel: {
    flex: 1,
    color: colors.inkSoft,
    fontFamily: fonts.medium,
    fontSize: 12,
  },
  assessmentMeasure: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  assessmentDelta: {
    width: 42,
    textAlign: 'right',
    color: colors.success,
    fontFamily: fonts.semiBold,
    fontSize: 12,
  },
  resultCard: {
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    marginTop: 10,
  },
  formLabel: {
    color: colors.ink,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    marginTop: 16,
    marginBottom: -7,
  },
  assessmentDone: {
    backgroundColor: colors.success,
  },
});
