import AsyncStorage from "@react-native-async-storage/async-storage";
import { useEffect, useRef } from "react";
import { deviceApi } from "../api/deviceApi";
import {
  getPushDeviceToken,
  subscribePushTokenRefresh,
  type PushDeviceToken,
} from "../services/notifications/firebaseNotificationService";
import type { AuthSession } from "../types/api";

const PUSH_TOKEN_KEY = "women-gym-push-token-v1";

const saveRegisteredToken = (token: PushDeviceToken | null) =>
  token
    ? AsyncStorage.setItem(PUSH_TOKEN_KEY, JSON.stringify(token))
    : AsyncStorage.removeItem(PUSH_TOKEN_KEY);

const readRegisteredToken = async () => {
  const raw = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as PushDeviceToken;
  } catch {
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
    return null;
  }
};

export function usePushRegistration(session: AuthSession | null) {
  const sessionRef = useRef(session);
  sessionRef.current = session;

  useEffect(() => {
    if (!session) return;
    let cancelled = false;

    void (async () => {
      try {
        const push = await getPushDeviceToken();
        if (!push || cancelled) return;
        await deviceApi.registerDevice(push.token, push.platform, session);
        await saveRegisteredToken(push);
      } catch (error) {
        console.log("Push registration failed", error);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [session]);

  useEffect(() => {
    const subscription = subscribePushTokenRefresh((push) => {
      const currentSession = sessionRef.current;
      if (!currentSession) return;
      void deviceApi
        .registerDevice(push.token, push.platform, currentSession)
        .then(() => saveRegisteredToken(push))
        .catch((error) =>
          console.log("Push token refresh registration failed", error),
        );
    });
    return () => subscription.remove();
  }, []);
}

export async function deregisterCachedPushToken(session: AuthSession | null) {
  if (!session) return;
  const push = await readRegisteredToken();
  if (!push) return;
  await deviceApi.deregisterDevice(push.token, session);
  await saveRegisteredToken(null);
}

