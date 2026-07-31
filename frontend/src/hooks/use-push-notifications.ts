import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';

import { api } from '@/src/api';

// Foreground behaviour: show heads-up + play sound so a real device sees the
// push when the app is in the foreground too (otherwise iOS just fires the
// notification silently).
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  } as any),
});

async function ensureAndroidChannel() {
  if (Platform.OS !== 'android') return;
  try {
    await Notifications.setNotificationChannelAsync('reminders', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#C4623A',
    });
  } catch {}
}

async function fetchExpoPushToken(): Promise<string | null> {
  // Real device is required — the web build and simulators just cannot
  // receive Expo push tokens.
  if (Platform.OS === 'web') return null;
  if (!Device.isDevice) return null;
  try {
    const perms = await Notifications.getPermissionsAsync();
    let status = perms.status;
    if (status !== 'granted') {
      const req = await Notifications.requestPermissionsAsync();
      status = req.status;
    }
    if (status !== 'granted') return null;

    const projectId =
      (Constants?.expoConfig as any)?.extra?.eas?.projectId ||
      (Constants as any)?.easConfig?.projectId ||
      undefined;
    const token = await Notifications.getExpoPushTokenAsync(
      projectId ? { projectId } : undefined,
    );
    return token?.data ?? null;
  } catch {
    return null;
  }
}

/**
 * Registers this device's Expo push token against the given user on the
 * backend. Safe to call multiple times — the backend upserts by token.
 * No-ops on web and simulators.
 */
export function usePushNotifications(userId: string | null | undefined) {
  const registeredRef = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;

    (async () => {
      await ensureAndroidChannel();
      const token = await fetchExpoPushToken();
      if (cancelled || !token) return;
      if (registeredRef.current === `${userId}:${token}`) return;
      try {
        await api.registerPushToken({
          user_id: userId,
          expo_push_token: token,
          device_platform: Platform.OS,
        });
        registeredRef.current = `${userId}:${token}`;
      } catch {
        // best-effort — the worker will just skip this user until we re-try
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [userId]);
}
