// src/notifications/notificationHelper.ts
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform, Linking } from 'react-native';
import type {
  TimestampTrigger,
  NotificationSettings,
  Event,
} from '@notifee/react-native';

import type { Task } from '../storage/taskStorage';
import { darkAlert } from '../components/DarkAlert';

export const isExpoGo =
  Constants.appOwnership === 'expo' ||
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient;

export const notificationsSupported = !isExpoGo;

const CHANNEL_ID = 'task-alarms-v1';
const AUTHORIZED_STATUS = 1;
const ENABLED_SETTING = 1;

let isBackgroundHandlerRegistered = false;

interface NotifeeBundle {
  notifee: typeof import('@notifee/react-native').default;
  AndroidImportance: typeof import('@notifee/react-native').AndroidImportance;
  AndroidVisibility: typeof import('@notifee/react-native').AndroidVisibility;
  TriggerType: typeof import('@notifee/react-native').TriggerType;
  RepeatFrequency: typeof import('@notifee/react-native').RepeatFrequency;
  AndroidCategory: typeof import('@notifee/react-native').AndroidCategory;
  EventType: typeof import('@notifee/react-native').EventType;
}

// Safe dynamic accessor for Notifee to prevent native crashes in Expo Go
const getNotifeeModule = (): NotifeeBundle | null => {
  if (isExpoGo) return null;

  try {
    const mod = require('@notifee/react-native');
    return {
      notifee: mod.default || mod,
      AndroidImportance: mod.AndroidImportance,
      AndroidVisibility: mod.AndroidVisibility,
      TriggerType: mod.TriggerType,
      RepeatFrequency: mod.RepeatFrequency,
      AndroidCategory: mod.AndroidCategory,
      EventType: mod.EventType,
    };
  } catch {
    return null;
  }
};

export const ensureNotifeeChannel = async (): Promise<void> => {
  if (!notificationsSupported || Platform.OS !== 'android') return;

  const n = getNotifeeModule();
  if (!n) return;

  try {
    await n.notifee.createChannel({
      id: CHANNEL_ID,
      name: 'Task alarms',
      importance: n.AndroidImportance?.HIGH ?? 4,
      visibility: n.AndroidVisibility?.PUBLIC ?? 1,
      bypassDnd: true,
      sound: 'default',
      vibration: true,
      vibrationPattern: [300, 250, 300, 250],
      lightColor: '#1F3A5F',
    });
  } catch (err) {
    console.warn('Could not create Notifee channel:', err);
  }
};

export const requestFullScreenIntentPermission = async (): Promise<void> => {
  if (!notificationsSupported || Platform.OS !== 'android') return;

  const n = getNotifeeModule();
  if (!n) return;

  try {
    const settings: NotificationSettings = await n.notifee.getNotificationSettings();
    if (settings.authorizationStatus !== AUTHORIZED_STATUS) return;

    if (Platform.Version >= 34) {
      const packageName =
        Constants.expoConfig?.android?.package ?? 'com.shashi.tasks';

      darkAlert(
        'Enable Full-Screen Alarms',
        'For alarms to appear over other apps and on the lock screen, please enable "Full-screen intents" for this app in Settings.',
        [
          { text: 'Not now', style: 'cancel' },
          {
            text: 'Open Settings',
            onPress: () =>
              Linking.sendIntent(
                'android.settings.MANAGE_APP_USE_FULL_SCREEN_INTENT',
                [{ key: 'android.provider.extra.APP_PACKAGE', value: packageName }]
              ),
          },
        ]
      );
    }
  } catch {
    // Not supported on all devices; fail silently.
  }
};

export const requestPermission = async (
  showSettingsDialog = false
): Promise<boolean> => {
  if (!notificationsSupported) return false;

  const n = getNotifeeModule();
  if (!n) return false;

  try {
    const settings: NotificationSettings = await n.notifee.getNotificationSettings();
    let status = settings.authorizationStatus;

    if (status !== AUTHORIZED_STATUS) {
      const requested = await n.notifee.requestPermission();
      status = requested.authorizationStatus;
    }

    if (status === AUTHORIZED_STATUS) {
      await ensureNotifeeChannel();
      return true;
    }

    if (showSettingsDialog && status === 0) {
      darkAlert(
        'Alarms are off',
        'Turn on alarms and reminders for this app in Android settings.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Open Settings',
            onPress: () => {
              if (Platform.OS === 'android') {
                Linking.openSettings();
              }
            },
          },
        ]
      );
    }
  } catch {
    // Fail silently
  }

  return false;
};

export const checkPermissions = async (): Promise<boolean> => {
  if (!notificationsSupported) return false;

  const n = getNotifeeModule();
  if (!n) return false;

  try {
    const settings: NotificationSettings = await n.notifee.getNotificationSettings();
    return settings.authorizationStatus === AUTHORIZED_STATUS;
  } catch {
    return false;
  }
};

export const checkAndRequestExactAlarmPermission = async (): Promise<boolean> => {
  if (!notificationsSupported || Platform.OS !== 'android') return false;

  const n = getNotifeeModule();
  if (!n) return false;

  try {
    const settings = await n.notifee.getNotificationSettings();
    if (settings.android?.alarm === ENABLED_SETTING) {
      return true;
    }

    darkAlert(
      'Exact Alarm Permission Required',
      'To schedule task alarms precisely, please allow exact alarms in settings.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Settings',
          onPress: async () => {
            await n.notifee.openAlarmPermissionSettings();
          },
        },
      ]
    );
  } catch {
    // Fail silently
  }

  return false;
};

export const scheduleTaskAlarm = async (task: Task): Promise<string | null> => {
  if (!notificationsSupported) return null;

  const n = getNotifeeModule();
  if (!n) return null;

  try {
    const hasNotificationPermission = await requestPermission();
    if (!hasNotificationPermission) return null;

    if (Platform.OS === 'android') {
      const hasAlarmPermission = await checkAndRequestExactAlarmPermission();
      if (!hasAlarmPermission) return null;
    }

    const triggerTime = new Date(task.reminderTime).getTime();
    if (Number.isNaN(triggerTime)) return null;

    if (task.repeatType === 'once' && triggerTime <= Date.now()) {
      return null;
    }

    const trigger: TimestampTrigger = {
      type: n.TriggerType?.TIMESTAMP ?? 0,
      timestamp: triggerTime,
      alarmManager: {
        allowWhileIdle: true,
      },
    };

    if (task.repeatType === 'daily') {
      trigger.repeatFrequency = n.RepeatFrequency?.DAILY ?? 1;
    }

    return await n.notifee.createTriggerNotification(
      {
        id: task.id,
        title: task.title,
        body: task.description || "It's time",
        android: {
          channelId: CHANNEL_ID,
          category: n.AndroidCategory?.ALARM ?? 'alarm',
          importance: n.AndroidImportance?.HIGH ?? 4,
          visibility: n.AndroidVisibility?.PUBLIC ?? 1,
          sound: 'default',
          fullScreenAction: {
            id: 'default',
            launchActivity: 'default',
          },
          pressAction: {
            id: 'default',
            launchActivity: 'default',
          },
          actions: [
            {
              title: 'Open',
              pressAction: { id: 'open-alarm' },
            },
          ],
        },
        data: { taskId: task.id },
      },
      trigger
    );
  } catch (error) {
    console.error('Error scheduling notifee alarm:', error);
    return null;
  }
};

export const cancelTaskAlarm = async (
  notificationId?: string | null
): Promise<void> => {
  if (!notificationsSupported || !notificationId) return;

  const n = getNotifeeModule();
  if (!n) return;

  try {
    await n.notifee.cancelTriggerNotification(notificationId);
  } catch (error) {
    console.error('Error cancelling notifee alarm:', error);
  }
};

/**
 * Sets up foreground and background event listeners for Notifee.
 * Returns an unsubscribe function for the foreground listener.
 */
export const setupNotificationHandlers = (
  onAlarmTriggered: (taskId: string) => void
): (() => void) => {
  if (!notificationsSupported) return () => {};

  const n = getNotifeeModule();
  if (!n) return () => {};

  const triggeredEventTypes = new Set<number>([
    n.EventType?.DELIVERED ?? 3,
    n.EventType?.PRESS ?? 1,
    n.EventType?.ACTION_PRESS ?? 2,
  ]);

  const handleEvent = (event: Event): void => {
    const taskId = event.detail.notification?.data?.taskId as
      | string
      | undefined;

    if (!taskId) return;

    if (triggeredEventTypes.has(event.type)) {
      onAlarmTriggered(taskId);
    }
  };

  try {
    const unsubscribeForeground = n.notifee.onForegroundEvent(handleEvent);

    if (!isBackgroundHandlerRegistered) {
      n.notifee.onBackgroundEvent(async (event: Event) => {
        handleEvent(event);
      });
      isBackgroundHandlerRegistered = true;
    }

    return unsubscribeForeground;
  } catch (error) {
    console.error('Error setting up notification handlers:', error);
    return () => {};
  }
};
