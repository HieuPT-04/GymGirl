import * as Notifications from "expo-notifications";
import * as Device from "expo-device";
import { Platform } from "react-native";

export async function configureNotifications() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("session-reminders", {
      name: "Nhắc lịch tập",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
}

export async function getPushDeviceToken() {
  await configureNotifications();

  if (!Device.isDevice) {
    console.log("Push notification cần thiết bị thật để test đầy đủ");
    return null;
  }

  const currentPermission = await Notifications.getPermissionsAsync();
  let status = currentPermission.status;

  if (status !== "granted") {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }

  if (status !== "granted") {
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
