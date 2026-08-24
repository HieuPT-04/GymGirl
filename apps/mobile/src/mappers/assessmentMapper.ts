import type {
  BackendCoachAssessmentQueueItem,
  BackendCustomerProfile,
  BackendFinalAssessment,
} from "../types/api";
import type { FinalAssessment, Measurement } from "../data";
import { vietnamDateParts } from "../utils/dateTime";

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .map((part) => part[0])
    .slice(-2)
    .join("")
    .toUpperCase();

export const finalAssessmentFromApi = (
  item: BackendCoachAssessmentQueueItem,
): FinalAssessment => {
  const initial = item.customerPackage.initialMeasurement;
  const finalMeasurement = item.assessment?.finalMeasurement;
  return {
    id: item.customerPackage.id,
    customerName: item.customerName,
    initials: initialsFor(item.customerName),
    packageName: item.customerPackage.planName,
    totalSessions: item.customerPackage.totalSessions,
    status:
      item.assessment?.status === "APPROVED"
        ? "COMPLETED"
        : item.assessment?.status === "SUBMITTED"
          ? "SUBMITTED"
          : "AWAITING_ASSESSMENT",
    initial: {
      weight: Number(initial?.weightKg ?? 0),
      bodyFat: Number(initial?.bodyFatPercentage ?? 0),
      muscle: Number(initial?.muscleMassKg ?? 0),
      chest: Number(initial?.bustCm ?? 0),
      waist: Number(initial?.waistCm ?? 0),
      hip: Number(initial?.hipCm ?? 0),
      height: Number(initial?.heightCm ?? 0),
    },
    final: finalMeasurement
      ? {
          weight: Number(finalMeasurement.weightKg ?? 0),
          bodyFat: Number(finalMeasurement.bodyFatPercentage ?? 0),
          muscle: Number(finalMeasurement.muscleMassKg ?? 0),
          chest: Number(finalMeasurement.bustCm ?? 0),
          waist: Number(finalMeasurement.waistCm ?? 0),
          hip: Number(finalMeasurement.hipCm ?? 0),
        }
      : undefined,
    completedAt: item.assessment?.submittedAt ?? undefined,
  };
};

export const customerAssessmentFromApi = (
  profile: BackendCustomerProfile,
  assessment: BackendFinalAssessment,
): FinalAssessment | undefined => {
  if (!assessment?.finalMeasurement) return undefined;
  const customerPackage = profile.packageHistory.find(
    (item) => item.id === assessment.customerPackageId,
  );
  const initial = assessment.initialMeasurement;
  const finalMeasurement = assessment.finalMeasurement;
  return {
    id: assessment.id,
    customerName: profile.customer.fullName,
    initials: initialsFor(profile.customer.fullName),
    packageName: customerPackage?.planName ?? "Gói tập",
    totalSessions: customerPackage?.totalSessions ?? 0,
    status: "COMPLETED",
    initial: {
      weight: Number(initial.weightKg ?? 0),
      bodyFat: Number(initial.bodyFatPercentage ?? 0),
      muscle: Number(initial.muscleMassKg ?? 0),
      chest: Number(initial.bustCm ?? 0),
      waist: Number(initial.waistCm ?? 0),
      hip: Number(initial.hipCm ?? 0),
      height: Number(initial.heightCm ?? 0),
    },
    final: {
      weight: Number(finalMeasurement.weightKg ?? 0),
      bodyFat: Number(finalMeasurement.bodyFatPercentage ?? 0),
      muscle: Number(finalMeasurement.muscleMassKg ?? 0),
      chest: Number(finalMeasurement.bustCm ?? 0),
      waist: Number(finalMeasurement.waistCm ?? 0),
      hip: Number(finalMeasurement.hipCm ?? 0),
    },
    completedAt: assessment.submittedAt ?? "Đã duyệt",
  };
};

export const customerAssessmentHistoryFromApi = (
  profile: BackendCustomerProfile,
): FinalAssessment[] =>
  (profile.finalAssessments ?? [])
    .slice()
    .sort((left, right) =>
      (right.submittedAt ?? "").localeCompare(left.submittedAt ?? ""),
    )
    .map((assessment) => customerAssessmentFromApi(profile, assessment))
    .filter((assessment): assessment is FinalAssessment => Boolean(assessment));

export const customerFinalAssessmentFromApi = (
  profile: BackendCustomerProfile,
): FinalAssessment | undefined => {
  const displayedPackageId =
    profile.currentPackage?.id ?? profile.packageHistory[0]?.id;
  const assessment = profile.finalAssessments?.find(
    (item) => item.customerPackageId === displayedPackageId,
  );
  return assessment
    ? customerAssessmentFromApi(profile, assessment)
    : undefined;
};

export const measurementHistoryFromApi = (
  profile: BackendCustomerProfile,
): Measurement[] => {
  const customerPackage = profile.currentPackage ?? profile.packageHistory[0];
  if (!customerPackage?.initialMeasurement) return [];
  const assessment = profile.finalAssessments?.find(
    (item) => item.customerPackageId === customerPackage.id,
  );
  const formatDate = (value?: string | null) => {
    if (!value) return "Ngày bắt đầu";
    const parts = vietnamDateParts(value);
    return `${parts.date}.${parts.month}.${parts.year}`;
  };
  const result: Measurement[] = [
    {
      id: `${customerPackage.id}-initial`,
      date: formatDate(
        customerPackage.activatedAt ?? customerPackage.createdAt,
      ),
      weight: `${Number(customerPackage.initialMeasurement.weightKg ?? 0)} kg`,
      waist: `${Number(customerPackage.initialMeasurement.waistCm ?? 0)} cm`,
      session: "Bắt đầu",
    },
  ];
  if (assessment?.finalMeasurement) {
    result.unshift({
      id: `${customerPackage.id}-final`,
      date: formatDate(assessment.reviewedAt ?? assessment.submittedAt),
      weight: `${Number(assessment.finalMeasurement.weightKg ?? 0)} kg`,
      waist: `${Number(assessment.finalMeasurement.waistCm ?? 0)} cm`,
      session: `Sau ${customerPackage.totalSessions} buổi`,
    });
  }
  return result;
};

