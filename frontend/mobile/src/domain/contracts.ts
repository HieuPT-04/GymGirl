/**
 * Mobile dùng chung hợp đồng dữ liệu với Admin và Backend API.
 * Các type trong src/data.ts chỉ là view model dành cho từng màn hình.
 */
export type {
  AssessmentStatus,
  Booking,
  BookingId,
  BookingStatus,
  ClassSession,
  ClassSessionId,
  ClassSessionStatus,
  Coach,
  CoachEmploymentType,
  CoachShiftRequest,
  Customer,
  CustomerId,
  CustomerPackage as DomainCustomerPackage,
  CustomerPackageId,
  FinalAssessment as DomainFinalAssessment,
  PackageStatus,
  PackageType,
  RequestStatus,
} from '@women-gym/contracts';
