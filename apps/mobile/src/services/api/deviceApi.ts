import { AuthSession } from "../backendApi";
// hoặc import AuthSession từ file type hiện tại của bạn

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function request(
  path: string,
  options: RequestInit,
  session: AuthSession,
) {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.accessToken}`,
      ...(options.headers ?? {}),
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(text || `Request failed: ${response.status}`);
  }

  return response;
}

export async function registerDevice(
  fcmToken: string,
  platform: string,
  session: AuthSession,
) {
  await request(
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
}

export async function deregisterDevice(fcmToken: string, session: AuthSession) {
  await request(
    "/api/devices/deregister",
    {
      method: "POST",
      body: JSON.stringify({
        fcmToken,
      }),
    },
    session,
  );
}
