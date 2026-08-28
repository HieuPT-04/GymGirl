import { mobileDeviceId, request } from "./client";
import type { AuthSession, BackendMe, OtpChallenge } from "../types/api";

export const authApi = {
  login: (phone: string, password: string | null, deviceId = mobileDeviceId) =>
    request<AuthSession>("/auth/login", { method: "POST", body: JSON.stringify({ phone, password, deviceId }) }),
  changePassword: (currentPassword: string | null, newPassword: string, session: AuthSession) =>
    request<void>("/auth/password/change", { method: "POST", body: JSON.stringify({ currentPassword, newPassword }) }, session),
  requestOtp: (phone: string, deviceId: string) =>
    request<OtpChallenge>("/auth/otp/request", { method: "POST", body: JSON.stringify({ phone, deviceId }) }),
  verifyOtp: (challengeId: string, code: string, deviceId: string) =>
    request<AuthSession>("/auth/otp/verify", { method: "POST", body: JSON.stringify({ challengeId, code, deviceId }) }),
  refresh: (refreshToken: string, deviceId = mobileDeviceId) =>
    request<AuthSession>("/auth/refresh", { method: "POST", body: JSON.stringify({ refreshToken, deviceId }) }),
  logout: (refreshToken: string, session: AuthSession) =>
    request<void>("/auth/logout", { method: "POST", body: JSON.stringify({ refreshToken }) }, session),
  logoutAll: (session: AuthSession) => request<void>("/auth/logout-all", { method: "POST" }, session),
  me: (session: AuthSession) => request<BackendMe>("/me", {}, session),
};
