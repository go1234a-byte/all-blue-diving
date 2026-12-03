/**
 * 여행 출발 알림 (로컬 예약 알림).
 * 출발 1시간 전, 출발 정각 두 번을 아바타 말투로 보냅니다.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { hm } from '@/lib/date';
import type { Trip } from '@/lib/types';

export const notificationsSupported = Platform.OS === 'ios' || Platform.OS === 'android';

export function configureNotifications() {
  if (!notificationsSupported) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('trip', {
      name: '여행 출발 알림',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#E4572E',
    }).catch(() => {});
  }
}

export async function ensurePermission(): Promise<boolean> {
  if (!notificationsSupported) return false;
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  const asked = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return asked.granted;
}

function avatarMessages(trip: Trip, avatarName: string) {
  const left = trip.checklist.filter(c => !c.done).map(c => c.label);
  const firstFood = trip.restaurants[0]?.name;
  return {
    before: {
      title: `${avatarName}: 출발 1시간 전이야! 🧳`,
      body: left.length
        ? `${trip.city} 갈 준비 됐어? 아직 ${left.slice(0, 3).join(', ')}${left.length > 3 ? ' 외 ' + (left.length - 3) + '개' : ''} 안 챙겼어!`
        : `${trip.city} 갈 짐 다 챙겼지? 여권 한 번만 더 확인하자!`,
    },
    depart: {
      title: `${avatarName}: 지금 출발할게! ✈️`,
      body: firstFood
        ? `${trip.city} 도착하면 제일 먼저 ${firstFood}부터 가 볼게. 사진 많이 찍어 올게!`
        : `${trip.city}에서 맛있는 거 먹고 사진 많이 찍어 올게!`,
    },
  };
}

export interface ScheduleResult {
  ids: string[];
  times: string[];
  reason?: string;
}

export async function scheduleTripNotifications(trip: Trip, avatarName: string): Promise<ScheduleResult> {
  await cancelTripNotifications(trip.notificationIds);
  if (!notificationsSupported) return { ids: [], times: [], reason: '이 기기(웹)에서는 알림을 예약할 수 없어요. 휴대폰 앱에서 저장해 주세요.' };
  const ok = await ensurePermission();
  if (!ok) return { ids: [], times: [], reason: '알림 권한이 꺼져 있어요. 설정에서 알림을 허용해 주세요.' };

  const depart = new Date(trip.departAt);
  const msg = avatarMessages(trip, avatarName);
  const plan = [
    { at: new Date(depart.getTime() - 60 * 60 * 1000), ...msg.before },
    { at: depart, ...msg.depart },
  ].filter(p => p.at.getTime() > Date.now() + 5000);

  const ids: string[] = [];
  const times: string[] = [];
  for (const p of plan) {
    const id = await Notifications.scheduleNotificationAsync({
      content: { title: p.title, body: p.body, data: { tripId: trip.id }, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: p.at,
        ...(Platform.OS === 'android' ? { channelId: 'trip' } : {}),
      },
    });
    ids.push(id);
    times.push(hm(p.at));
  }
  return { ids, times, reason: plan.length ? undefined : '출발 시각이 이미 지나서 예약할 알림이 없어요.' };
}

export async function cancelTripNotifications(ids: string[]) {
  if (!notificationsSupported) return;
  await Promise.all(ids.map(id => Notifications.cancelScheduledNotificationAsync(id).catch(() => {})));
}

/** 바로 확인용: 5초 뒤 알림 */
export async function sendTestNotification(avatarName: string): Promise<string | null> {
  if (!notificationsSupported) return '웹에서는 알림을 보낼 수 없어요.';
  if (!(await ensurePermission())) return '알림 권한이 꺼져 있어요.';
  await Notifications.scheduleNotificationAsync({
    content: { title: `${avatarName}: 알림 테스트야!`, body: '여행 출발 알림은 이렇게 도착해요 🧳' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 5,
      ...(Platform.OS === 'android' ? { channelId: 'trip' } : {}),
    },
  });
  return null;
}
