import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { Platform } from "react-native";

export type PushDeviceToken = {
  token: string;
  platform: string;
};

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

export const isAndroidExpoGo = () =>
  Platform.OS === "android" &&
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient &&
  Boolean(Constants.expoGoConfig);

export const canUseRemotePushNotifications = () => !isAndroidExpoGo();

export async function configureNotifications() {
  if (Platform.OS === "android") {
    await Notifications.setNotificationChannelAsync("workout-reminders", {
      name: "Workout Reminders",
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
    });
  }
}

export async function requestPermission() {
  if (!canUseRemotePushNotifications()) {
    console.log(
      "Android remote push notifications are unavailable in Expo Go on SDK 53+. Use a development build.",
    );
    return false;
  }

  const currentPermission = await Notifications.getPermissionsAsync();
  if (currentPermission.status === "granted") return true;
  const requested = await Notifications.requestPermissionsAsync();
  return requested.status === "granted";
}

export async function getPushDeviceToken(): Promise<PushDeviceToken | null> {
  await configureNotifications();

  if (!canUseRemotePushNotifications()) {
    console.log(
      "Skip remote push token registration in Expo Go Android. Build with expo-dev-client for FCM tokens.",
    );
    return null;
  }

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
) => {
  if (!canUseRemotePushNotifications()) {
    return { remove: () => undefined };
  }

  return Notifications.addPushTokenListener((token) => {
    listener({ token: String(token.data), platform: Platform.OS });
  });
};

export const subscribeForegroundNotification = (
  listener: (notification: Notifications.Notification) => void,
) => Notifications.addNotificationReceivedListener(listener);

export const subscribeNotificationResponse = (
  listener: (response: Notifications.NotificationResponse) => void,
) => Notifications.addNotificationResponseReceivedListener(listener);
