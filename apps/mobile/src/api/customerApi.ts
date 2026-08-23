import { request } from "./client";
import type { AuthSession, BackendBooking, BackendCustomerProfile, BackendSchedule } from "../types/api";

export const customerApi = {
  customerProfile: (session: AuthSession) => request<BackendCustomerProfile>("/me/customer-profile", {}, session),
  schedule: (week: "current" | "next", session: AuthSession) =>
    request<BackendSchedule>(`/me/schedule?week=${week}`, {}, session),
  bookings: (session: AuthSession) => request<BackendBooking[]>("/me/bookings", {}, session),
};

