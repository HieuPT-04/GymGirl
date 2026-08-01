import { packageMeta, type Booking, type Coach, type CoachScheduleRequest, type PackageType, type SlotAssignment } from '../types/admin';

export function getRequiredCoachCount(customerCount: number, packageType: PackageType) {
  return Math.ceil(customerCount / packageMeta[packageType].capacity);
}

export function isCoachAvailable(coach: Coach, requests: CoachScheduleRequest[], date: string, startTime: string) {
  if (coach.status !== 'ACTIVE') return false;
  if (coach.employment === 'FULL_TIME') return true;
  return requests.some((item) => item.coachId === coach.id && item.date === date && item.startTime === startTime && item.status === 'APPROVED');
}

export function getScheduleIssues(bookings: Booking[], assignments: SlotAssignment[]) {
  const issues: string[] = [];
  const active = bookings.filter((booking) => !['CANCELLED', 'NO_SHOW'].includes(booking.status));
  const unassigned = active.filter((booking) => !booking.classSessionId || !booking.assignedCoachId || booking.status === 'REGISTERED');
  if (unassigned.length) issues.push(`${unassigned.length} booking chưa được phân PT`);

  const duplicateKeys = assignments.map((item) => `${item.date}|${item.startTime}|${item.coachId}`);
  if (new Set(duplicateKeys).size !== duplicateKeys.length) issues.push('Có PT bị phân trùng ca');

  for (const assignment of assignments) {
    const assigned = active.filter((booking) => booking.classSessionId === assignment.id);
    if (assigned.length > assignment.capacity) issues.push(`PT ${assignment.coachId} vượt sức chứa tại ${assignment.startTime}`);
  }

  for (const booking of active.filter((item) => item.assignedCoachId || item.classSessionId)) {
    const valid = assignments.some((item) => item.id === booking.classSessionId && item.date === booking.date && item.startTime === booking.startTime && item.packageType === booking.packageType && item.coachId === booking.assignedCoachId);
    if (!valid) issues.push(`Booking ${booking.id} không khớp phân công PT`);
  }
  return [...new Set(issues)];
}
