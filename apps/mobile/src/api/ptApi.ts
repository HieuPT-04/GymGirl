import { request } from "./client";
import type {
  AuthSession,
  BackendBooking,
  BackendCoach,
  BackendCoachAssessmentQueueItem,
  BackendCoachChangeRequest,
  BackendCoachClass,
  BackendCoachTimeRange,
  BackendCurrentScheduleWeeks,
  BackendFinalAssessment,
} from "../types/api";

const idempotencyKey = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const ptApi = {
  coachClasses: (from: string, to: string, session: AuthSession) =>
    request<BackendCoachClass[]>(`/me/coach/classes?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {}, session),
  coachProfile: (session: AuthSession) => request<BackendCoach>("/me/coach", {}, session),
  currentScheduleWeeks: (branchId: string, session: AuthSession) =>
    request<BackendCurrentScheduleWeeks>(`/schedule-weeks/current?branchId=${encodeURIComponent(branchId)}`, {}, session),
  coachSchedule: (coachId: string, from: string, to: string, session: AuthSession) =>
    request<BackendCoachTimeRange[]>(`/coaches/${coachId}/schedule?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {}, session),
  createCoachAvailability: (startsAt: string, endsAt: string, session: AuthSession) =>
    request<BackendCoachTimeRange>("/coach-availabilities", { method: "POST", body: JSON.stringify({ startsAt, endsAt }) }, session),
  deleteCoachAvailability: (availabilityId: string, session: AuthSession) =>
    request<void>(`/coach-availabilities/${encodeURIComponent(availabilityId)}`, { method: "DELETE" }, session),
  coachChangeRequests: (session: AuthSession) =>
    request<BackendCoachChangeRequest[]>("/me/coach/change-requests", {}, session),
  createCoachChangeRequest: (payload: {
    type: "EMPLOYMENT_TYPE" | "LEAVE";
    targetEmploymentType?: "FULL_TIME" | "PART_TIME";
    startsAt?: string;
    endsAt?: string;
    reason: string;
  }, session: AuthSession) =>
    request<BackendCoachChangeRequest>("/me/coach/change-requests", { method: "POST", body: JSON.stringify(payload) }, session),
  recordAttendance: (classSessionId: string, bookingId: string, status: "CHECKED_IN" | "NO_SHOW", session: AuthSession) =>
    request<BackendBooking>(`/class-sessions/${classSessionId}/attendance/${bookingId}`, { method: "PUT", body: JSON.stringify({ status }) }, session),
  closeClass: (classSessionId: string, session: AuthSession) =>
    request(`/class-sessions/${classSessionId}/close`, {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey("mobile-close") },
    }, session),
  coachFinalAssessments: (session: AuthSession) =>
    request<BackendCoachAssessmentQueueItem[]>("/me/coach/final-assessments", {}, session),
  submitFinalAssessment: (customerPackageId: string, values: {
    heightCm: number;
    weightKg: number;
    bodyFatPercentage?: number;
    muscleMassKg?: number;
    bustCm: number;
    waistCm: number;
    hipCm: number;
    comment: string;
  }, session: AuthSession) =>
    request<BackendFinalAssessment>(`/customer-packages/${customerPackageId}/final-assessment/submit`, {
      method: "POST",
      body: JSON.stringify(values),
    }, session),
};
