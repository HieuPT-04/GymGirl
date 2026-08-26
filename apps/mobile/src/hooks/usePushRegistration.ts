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
let activeRegistrationKey: string | null = null;
let activeRegistrationPromise: Promise<void> | null = null;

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

const registrationKeyFor = (token: PushDeviceToken, session: AuthSession) =>
  `${session.accessToken}:${token.platform}:${token.token}`;

async function registerPushTokenOnce(token: PushDeviceToken, session: AuthSession) {
  const registered = await readRegisteredToken();
  if (
    registered?.token === token.token &&
    registered.platform === token.platform
  ) {
    return;
  }

  const registrationKey = registrationKeyFor(token, session);
  if (activeRegistrationKey === registrationKey && activeRegistrationPromise) {
    return activeRegistrationPromise;
  }

  activeRegistrationKey = registrationKey;
  activeRegistrationPromise = deviceApi
    .registerDevice(token.token, token.platform, session)
    .then(() => saveRegisteredToken(token))
    .finally(() => {
      if (activeRegistrationKey === registrationKey) {
        activeRegistrationKey = null;
        activeRegistrationPromise = null;
      }
    });

  return activeRegistrationPromise;
}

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
        await registerPushTokenOnce(push, session);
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
      void registerPushTokenOnce(push, currentSession)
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
