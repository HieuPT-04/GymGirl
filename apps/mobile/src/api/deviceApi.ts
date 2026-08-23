import { request } from "./client";
import type { AuthSession } from "../types/api";

export const deviceApi = {
  registerDevice: async (
    fcmToken: string,
    platform: string,
    session: AuthSession,
  ): Promise<void> => {
    try {
      console.log("[DeviceAPI] Registering device...", {
        platform,
        tokenPreview: `${fcmToken.slice(0, 15)}...`,
      });

      await request<void>(
        "/api/devices/register",
        {
          method: "POST",
          body: JSON.stringify({
            fcmToken,
            platform,
          }),
        },
        session,
      );

      console.log("[DeviceAPI] Device registered successfully");
    } catch (error) {
      console.error("[DeviceAPI] Register device failed:", error);
      throw error;
    }
  },

  deregisterDevice: async (
    fcmToken: string,
    session: AuthSession,
  ): Promise<void> => {
    try {
      console.log("[DeviceAPI] Deregistering device...", {
        tokenPreview: `${fcmToken.slice(0, 15)}...`,
      });

      await request<void>(
        "/api/devices/deregister",
        {
          method: "POST",
          body: JSON.stringify({
            fcmToken,
          }),
        },
        session,
      );

      console.log("[DeviceAPI] Device deregistered successfully");
    } catch (error) {
      console.error("[DeviceAPI] Deregister device failed:", error);
      throw error;
    }
  },
};

export const { registerDevice, deregisterDevice } = deviceApi;
