import { request } from "./client";
import type { AuthSession, BackendBooking } from "../types/api";

const idempotencyKey = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export const bookingApi = {
  createBooking: (startsAt: string, session: AuthSession) =>
    request<BackendBooking>("/me/bookings", { method: "POST", headers: { "Idempotency-Key": idempotencyKey("mobile-book") }, body: JSON.stringify({ startsAt }) }, session),
  cancelBooking: (bookingId: string, session: AuthSession) =>
    request<BackendBooking>(`/me/bookings/${bookingId}`, { method: "DELETE" }, session),
  rescheduleBooking: (bookingId: string, startsAt: string, session: AuthSession) =>
    request<BackendBooking>(`/me/bookings/${bookingId}/reschedule`, {
      method: "PATCH",
      headers: { "Idempotency-Key": idempotencyKey("mobile-reschedule") },
      body: JSON.stringify({ startsAt }),
    }, session),
};
