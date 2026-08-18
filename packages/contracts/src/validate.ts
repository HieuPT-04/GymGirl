import {
  PACKAGE_CAPACITY,
  PACKAGE_PLAN_CAPACITY,
  type ApiDomainSnapshot,
  type DomainSnapshot,
} from './index.js';

export function validateDomainSnapshot(snapshot: DomainSnapshot): string[] {
  const issues: string[] = [];
  const customers = new Map(snapshot.customers.map((item) => [item.id, item]));
  const packages = new Map(snapshot.packages.map((item) => [item.id, item]));
  const coaches = new Map(snapshot.coaches.map((item) => [item.id, item]));
  const sessions = new Map(snapshot.classSessions.map((item) => [item.id, item]));

  snapshot.customers.forEach((customer) => {
    const currentPackage = packages.get(customer.currentPackageId);
    if (!currentPackage) issues.push(`Customer ${customer.id} trỏ tới gói không tồn tại ${customer.currentPackageId}.`);
    else if (currentPackage.customerId !== customer.id) issues.push(`Gói hiện tại ${currentPackage.id} không thuộc Customer ${customer.id}.`);
  });
  snapshot.packages.forEach((pkg) => {
    if (!customers.has(pkg.customerId)) issues.push(`Package ${pkg.id} trỏ tới Customer không tồn tại ${pkg.customerId}.`);
    if (pkg.totalSessions <= 0) issues.push(`Package ${pkg.id} có totalSessions không hợp lệ.`);
    if (pkg.completedSessions < 0 || pkg.completedSessions > pkg.totalSessions) issues.push(`Package ${pkg.id} có completedSessions ngoài giới hạn.`);
  });
  snapshot.shiftRequests.forEach((request) => {
    const coach = coaches.get(request.coachId);
    if (!coach) issues.push(`ShiftRequest ${request.id} trỏ tới PT không tồn tại ${request.coachId}.`);
    else if (coach.employment === 'FULL_TIME') issues.push(`PT Full-time ${coach.id} không được tạo ShiftRequest theo giờ.`);
  });
  snapshot.classSessions.forEach((session) => {
    if (!coaches.has(session.coachId)) issues.push(`ClassSession ${session.id} trỏ tới PT không tồn tại ${session.coachId}.`);
    if (session.capacity !== PACKAGE_CAPACITY[session.packageType]) issues.push(`ClassSession ${session.id} sai sức chứa của ${session.packageType}.`);
  });
  snapshot.bookings.forEach((booking) => {
    const customer = customers.get(booking.customerId);
    const pkg = packages.get(booking.packageId);
    const session = booking.classSessionId ? sessions.get(booking.classSessionId) : undefined;
    if (!customer) issues.push(`Booking ${booking.id} trỏ tới Customer không tồn tại ${booking.customerId}.`);
    if (!pkg) issues.push(`Booking ${booking.id} trỏ tới Package không tồn tại ${booking.packageId}.`);
    else {
      if (pkg.customerId !== booking.customerId) issues.push(`Booking ${booking.id} dùng Package không thuộc Customer.`);
      if (pkg.type !== booking.packageType) issues.push(`Booking ${booking.id} có packageType không khớp Package.`);
    }
    if (booking.status === 'REGISTERED' && (booking.classSessionId || booking.assignedCoachId)) issues.push(`Booking ${booking.id} REGISTERED nhưng đã có phân công.`);
    if (booking.status === 'ASSIGNED' && (!booking.classSessionId || !booking.assignedCoachId)) issues.push(`Booking ${booking.id} ASSIGNED nhưng thiếu lớp hoặc PT.`);
    if (booking.classSessionId && !session) issues.push(`Booking ${booking.id} trỏ tới ClassSession không tồn tại ${booking.classSessionId}.`);
    if (session) {
      if (session.packageType !== booking.packageType || session.date !== booking.date || session.startTime !== booking.startTime) issues.push(`Booking ${booking.id} không khớp thời gian/loại gói của ClassSession.`);
      if (booking.assignedCoachId !== session.coachId) issues.push(`Booking ${booking.id} có assignedCoachId không khớp ClassSession.`);
    }
  });
  snapshot.assessments.forEach((assessment) => {
    const pkg = packages.get(assessment.packageId);
    if (!customers.has(assessment.customerId)) issues.push(`Assessment ${assessment.id} trỏ tới Customer không tồn tại.`);
    if (!pkg || pkg.customerId !== assessment.customerId) issues.push(`Assessment ${assessment.id} dùng Package không thuộc Customer.`);
    if (assessment.assignedCoachId && !coaches.has(assessment.assignedCoachId)) issues.push(`Assessment ${assessment.id} trỏ tới PT không tồn tại.`);
  });
  snapshot.payments.forEach((payment) => {
    const pkg = packages.get(payment.packageId);
    if (!pkg || pkg.customerId !== payment.customerId) issues.push(`Payment ${payment.id} dùng Package không thuộc Customer.`);
    else if (payment.amount !== pkg.salePrice) issues.push(`Payment ${payment.id} chưa bằng đủ giá gói.`);
  });
  return issues;
}

export function validateApiDomainSnapshot(snapshot: ApiDomainSnapshot): string[] {
  const issues: string[] = [];
  const customers = new Map(snapshot.customers.map((item) => [item.id, item]));
  const packages = new Map(snapshot.packages.map((item) => [item.id, item]));
  const coaches = new Map(snapshot.coaches.map((item) => [item.id, item]));
  const weeks = new Map(snapshot.scheduleWeeks.map((item) => [item.id, item]));
  const sessions = new Map(snapshot.classSessions.map((item) => [item.id, item]));

  snapshot.packages.forEach((pkg) => {
    if (!customers.has(pkg.customerId)) issues.push(`Package ${pkg.id} trỏ tới Customer không tồn tại.`);
    if (pkg.completedSessions < 0 || pkg.completedSessions > pkg.totalSessions) issues.push(`Package ${pkg.id} có tiến độ ngoài giới hạn.`);
  });
  snapshot.coachAvailabilities.forEach((availability) => {
    const coach = coaches.get(availability.coachId);
    if (!coach) issues.push(`Availability ${availability.id} trỏ tới PT không tồn tại.`);
    else if (coach.employmentType === 'FULL_TIME') issues.push(`PT Full-time ${coach.id} không tạo availability theo giờ.`);
    if (availability.startsAt >= availability.endsAt) issues.push(`Availability ${availability.id} có thời gian không hợp lệ.`);
  });
  snapshot.classSessions.forEach((session) => {
    if (!weeks.has(session.scheduleWeekId)) issues.push(`ClassSession ${session.id} trỏ tới tuần không tồn tại.`);
    if (session.coachId && !coaches.has(session.coachId)) issues.push(`ClassSession ${session.id} trỏ tới PT không tồn tại.`);
    if (session.capacity !== PACKAGE_PLAN_CAPACITY[session.planCode]) issues.push(`ClassSession ${session.id} sai sức chứa.`);
    if (session.assignedBookingCount < 0 || session.assignedBookingCount > session.capacity) issues.push(`ClassSession ${session.id} có sĩ số ngoài giới hạn.`);
  });
  snapshot.bookings.forEach((booking) => {
    const pkg = packages.get(booking.customerPackageId);
    const session = booking.classSessionId ? sessions.get(booking.classSessionId) : undefined;
    if (!customers.has(booking.customerId)) issues.push(`Booking ${booking.id} trỏ tới Customer không tồn tại.`);
    if (!weeks.has(booking.scheduleWeekId)) issues.push(`Booking ${booking.id} trỏ tới tuần không tồn tại.`);
    if (!pkg || pkg.customerId !== booking.customerId) issues.push(`Booking ${booking.id} dùng Package không thuộc Customer.`);
    else if (pkg.planCode !== booking.planCode) issues.push(`Booking ${booking.id} có planCode không khớp Package.`);
    if (booking.planCapacity !== PACKAGE_PLAN_CAPACITY[booking.planCode]) issues.push(`Booking ${booking.id} sai sức chứa.`);
    if (booking.status === 'REGISTERED' && booking.classSessionId) issues.push(`Booking ${booking.id} REGISTERED nhưng đã có lớp.`);
    if (booking.status === 'ASSIGNED' && !booking.classSessionId) issues.push(`Booking ${booking.id} ASSIGNED nhưng thiếu lớp.`);
    if (booking.classSessionId && !session) issues.push(`Booking ${booking.id} trỏ tới lớp không tồn tại.`);
    if (session && (session.planCode !== booking.planCode || session.startsAt !== booking.startsAt || session.endsAt !== booking.endsAt)) issues.push(`Booking ${booking.id} không khớp lớp.`);
  });
  snapshot.assessments.forEach((assessment) => {
    if (!packages.has(assessment.customerPackageId)) issues.push(`Assessment ${assessment.id} trỏ tới Package không tồn tại.`);
    if (assessment.assignedCoachId && !coaches.has(assessment.assignedCoachId)) issues.push(`Assessment ${assessment.id} trỏ tới PT không tồn tại.`);
    if (assessment.status === 'SUBMITTED' && !assessment.finalMeasurement) issues.push(`Assessment ${assessment.id} SUBMITTED nhưng thiếu số đo cuối.`);
  });
  snapshot.payments.forEach((payment) => {
    const pkg = packages.get(payment.customerPackageId);
    if (!pkg || pkg.customerId !== payment.customerId) issues.push(`Payment ${payment.id} dùng Package không thuộc Customer.`);
    else if (payment.amountVnd !== pkg.priceVnd) issues.push(`Payment ${payment.id} chưa thu đủ giá gói.`);
  });
  return issues;
}
