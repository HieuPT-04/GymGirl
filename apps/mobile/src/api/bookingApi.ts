import { request } from "./client";
import type { AuthSession, BackendBooking } from "../types/api";

export const bookingApi = {
  createBooking: (startsAt: string, session: AuthSession) =>
    request<BackendBooking>("/me/bookings", { method: "POST", body: JSON.stringify({ startsAt }) }, session),
  cancelBooking: (bookingId: string, session: AuthSession) =>
    request<BackendBooking>(`/me/bookings/${bookingId}`, { method: "DELETE" }, session),
  rescheduleBooking: (bookingId: string, startsAt: string, session: AuthSession) =>
    request<BackendBooking>(`/me/bookings/${bookingId}/reschedule`, {
      method: "PATCH",
      headers: { "Idempotency-Key": `mobile-reschedule-${bookingId}-${Date.now()}` },
      body: JSON.stringify({ startsAt }),
    }, session),
};

