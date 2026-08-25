import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

export type PushDeviceToken = {
  token: string;
  platform: string;
};

export async function configureNotifications() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("session-reminders", {
      name: "Nhắc lịch tập",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
}

export async function requestPermission() {
  const currentPermission = await Notifications.getPermissionsAsync();
  if (currentPermission.status === "granted") return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === "granted";
}

export async function getPushDeviceToken(): Promise<PushDeviceToken | null> {
  await configureNotifications();

  if (!Device.isDevice) {
    console.log("Push notification cần thiết bị thật để test đầy đủ");
    return null;
  }

  const granted = await requestPermission();
  if (!granted) {
    console.log("User không cấp quyền notification");
    return null;
  }

  const deviceToken = await Notifications.getDevicePushTokenAsync();
  console.log("Native push token:", deviceToken.data);

  return {
    token: String(deviceToken.data),
    platform: Platform.OS,
  };
}

export const subscribePushTokenRefresh = (
  listener: (token: PushDeviceToken) => void,
) =>
  Notifications.addPushTokenListener((token) => {
    listener({ token: String(token.data), platform: Platform.OS });
  });

export const subscribeForegroundNotification = (
  listener: (notification: Notifications.Notification) => void,
) => Notifications.addNotificationReceivedListener(listener);

export const subscribeNotificationResponse = (
  listener: (response: Notifications.NotificationResponse) => void,
) => Notifications.addNotificationResponseReceivedListener(listener);

