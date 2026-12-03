import { useMemo, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import { Card, ModeBadge, Screen } from '@/components/ui/Screen';
import { toast } from '@/components/ui/Toast';
import { hm, koDateTime, parseLocal, uid, untilText, ymd } from '@/lib/date';
import { MOCK_CITIES } from '@/lib/mockData';
import type { ChecklistItem, Trip, TripRestaurant } from '@/lib/types';
import {
  cancelTripNotifications,
  notificationsSupported,
  scheduleTripNotifications,
  sendTestNotification,
} from '@/services/notification';
import { useTravelStore } from '@/store/useTravelStore';

const DEFAULT_CHECKLIST = ['여권', '항공권·e티켓', '휴대폰 충전기', '환전·트래블카드', 'eSIM·포켓 와이파이', '우산'];

const newChecklist = (): ChecklistItem[] => DEFAULT_CHECKLIST.map(label => ({ id: uid('c_'), label, done: false }));

function blankDraft() {
  const d = new Date(Date.now() + 3 * 864e5);
  return { id: '', city: '도쿄', date: ymd(d), time: '09:00', restaurants: [] as TripRestaurant[], checklist: newChecklist() };
}

export default function PlannerScreen() {
  const trips = useTravelStore(s => s.trips);
  const saveTrip = useTravelStore(s => s.saveTrip);
  const deleteTrip = useTravelStore(s => s.deleteTrip);
  const recent = useTravelStore(s => s.recentPlaces);
  const diary = useTravelStore(s => s.diary);
  const avatarName = useTravelStore(s => s.avatarName);

  const [draft, setDraft] = useState(blankDraft);
  const [restaurantInput, setRestaurantInput] = useState('');
  const [itemInput, setItemInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const departAt = parseLocal(draft.date, draft.time);
  const suggestions = useMemo(() => {
    const seen = new Set(draft.restaurants.map(r => r.name));
    const pool = [
      ...recent.filter(r => !draft.city || r.city.includes(draft.city) || draft.city.includes(r.city)),
      ...diary.map(d => ({ id: d.placeId, name: d.placeName, city: d.city })),
    ];
    return pool.filter(r => !seen.has(r.name) && (seen.add(r.name), true)).slice(0, 6);
  }, [recent, diary, draft.restaurants, draft.city]);

  const set = (patch: Partial<typeof draft>) => setDraft(d => ({ ...d, ...patch }));

  function addRestaurant(r: TripRestaurant) {
    if (!r.name.trim() || draft.restaurants.some(x => x.name === r.name)) return;
    set({ restaurants: [...draft.restaurants, { ...r, name: r.name.trim() }] });
    setRestaurantInput('');
  }

  async function save() {
    setError(null);
    if (!draft.city.trim()) return setError('여행 도시를 적어 주세요.');
    if (!departAt) return setError('출발 날짜는 YYYY-MM-DD, 시간은 HH:MM 형식으로 적어 주세요.');
    if (departAt.getTime() < Date.now()) return setError('출발 시각이 이미 지났어요.');
    setSaving(true);
    const prev = trips.find(t => t.id === draft.id);
    const trip: Trip = {
      id: draft.id || uid('trip_'),
      city: draft.city.trim(),
      departAt: departAt.toISOString(),
      restaurants: draft.restaurants,
      checklist: draft.checklist,
      notificationIds: prev?.notificationIds ?? [],
      notifyTimes: [],
      createdAt: prev?.createdAt ?? new Date().toISOString(),
    };
    try {
      const r = await scheduleTripNotifications(trip, avatarName);
      saveTrip({ ...trip, notificationIds: r.ids, notifyTimes: r.times });
      if (r.ids.length) toast(`저장했어요. 알림 ${r.ids.length}개 예약: ${r.times.join(', ')}`, 'success');
      else toast(`일정은 저장했어요. ${r.reason ?? ''}`, r.reason ? 'info' : 'success');
      setDraft(blankDraft());
    } catch (e) {
      saveTrip(trip);
      toast(`일정은 저장했지만 알림 예약에 실패했어요 (${(e as Error).message})`, 'error');
    } finally {
      setSaving(false);
    }
  }

  function edit(t: Trip) {
    const d = new Date(t.departAt);
    setDraft({ id: t.id, city: t.city, date: ymd(d), time: hm(d), restaurants: t.restaurants, checklist: t.checklist });
  }

  async function remove(t: Trip) {
    await cancelTripNotifications(t.notificationIds);
    deleteTrip(t.id);
    toast('일정과 알림을 지웠어요.');
  }

  function toggleSaved(t: Trip, itemId: string) {
    saveTrip({ ...t, checklist: t.checklist.map(c => (c.id === itemId ? { ...c, done: !c.done } : c)) });
  }

  const quickDates = [
    { label: '내일', d: new Date(Date.now() + 864e5) },
    { label: '3일 뒤', d: new Date(Date.now() + 3 * 864e5) },
    { label: '다음 주', d: new Date(Date.now() + 7 * 864e5) },
  ];

  return (
    <Screen
      title="여행 일정"
      subtitle="출발 1시간 전과 출발 정각에 아바타가 알려 줘요"
      right={<ModeBadge live={notificationsSupported} liveText="알림 사용 가능" mockText="웹: 알림 미지원" />}
    >
      {/* 예정된 여행 */}
      {trips.map(t => {
        const done = t.checklist.filter(c => c.done).length;
        return (
          <Card key={t.id} className="gap-2">
            <View className="flex-row items-start justify-between">
              <View className="flex-1">
                <Text className="text-xs font-bold text-brand">{untilText(t.departAt)}</Text>
                <Text className="text-xl font-extrabold text-ink">✈️ {t.city}</Text>
                <Text className="text-[13px] text-muted">{koDateTime(t.departAt)} 출발</Text>
              </View>
              <View className="items-end gap-1">
                <Pressable onPress={() => edit(t)}><Text className="font-semibold text-sea">수정</Text></Pressable>
                <Pressable onPress={() => remove(t)}><Text className="font-semibold text-[#B3261E]">삭제</Text></Pressable>
              </View>
            </View>
            {t.restaurants.length > 0 && (
              <Text className="text-[13px] text-ink">🍽 {t.restaurants.map(r => r.name).join(' → ')}</Text>
            )}
            <Text className="text-[12px] text-muted">
              🔔 {t.notifyTimes.length ? `알림 ${t.notifyTimes.join(', ')} 예약됨` : '예약된 알림 없음'} · 준비물 {done}/{t.checklist.length}
            </Text>
            <View className="flex-row flex-wrap gap-1.5">
              {t.checklist.map(c => (
                <Pressable key={c.id} onPress={() => toggleSaved(t, c.id)} className={`rounded-full border px-2.5 py-1 ${c.done ? 'border-sea bg-sea/10' : 'border-line bg-paper'}`}>
                  <Text className={`text-[12px] ${c.done ? 'text-sea line-through' : 'text-ink'}`}>{c.done ? '✓ ' : ''}{c.label}</Text>
                </Pressable>
              ))}
            </View>
          </Card>
        );
      })}

      {/* 편집기 */}
      <Card className="gap-4">
        <Text className="text-lg font-extrabold text-ink">{draft.id ? '일정 수정' : '새 여행 만들기'}</Text>

        <View className="gap-1.5">
          <Text className="text-xs font-bold text-muted">여행 도시</Text>
          <TextInput value={draft.city} onChangeText={city => set({ city })} placeholder="예: 오사카" placeholderTextColor="#98A2B3" className="rounded-2xl border border-line bg-paper px-3 py-3 text-ink" />
          <View className="flex-row flex-wrap gap-1.5">
            {MOCK_CITIES.map(c => (
              <Pressable key={c.name} onPress={() => set({ city: c.name })} className={`rounded-full px-3 py-1 ${draft.city === c.name ? 'bg-ink' : 'bg-paper'}`}>
                <Text className={`text-[12px] font-semibold ${draft.city === c.name ? 'text-white' : 'text-ink'}`}>{c.name}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View className="flex-row gap-3">
          <View className="flex-1 gap-1.5">
            <Text className="text-xs font-bold text-muted">출발 날짜</Text>
            <TextInput value={draft.date} onChangeText={date => set({ date })} placeholder="YYYY-MM-DD" placeholderTextColor="#98A2B3" className="rounded-2xl border border-line bg-paper px-3 py-3 font-mono text-ink" />
          </View>
          <View className="w-28 gap-1.5">
            <Text className="text-xs font-bold text-muted">시간</Text>
            <TextInput value={draft.time} onChangeText={time => set({ time })} placeholder="HH:MM" placeholderTextColor="#98A2B3" className="rounded-2xl border border-line bg-paper px-3 py-3 font-mono text-ink" />
          </View>
        </View>
        <View className="flex-row flex-wrap gap-1.5">
          {quickDates.map(q => (
            <Pressable key={q.label} onPress={() => set({ date: ymd(q.d) })} className="rounded-full bg-paper px-3 py-1">
              <Text className="text-[12px] text-ink">{q.label}</Text>
            </Pressable>
          ))}
          {['07:00', '09:00', '13:00', '18:00'].map(t => (
            <Pressable key={t} onPress={() => set({ time: t })} className="rounded-full bg-paper px-3 py-1">
              <Text className="font-mono text-[12px] text-ink">{t}</Text>
            </Pressable>
          ))}
        </View>
        <Text className="text-[12px] text-muted">
          {departAt ? `${koDateTime(departAt.toISOString())} 출발 · 알림 ${hm(new Date(departAt.getTime() - 3600e3))}, ${hm(departAt)}` : '날짜와 시간을 확인해 주세요'}
        </Text>

        <View className="gap-1.5">
          <Text className="text-xs font-bold text-muted">방문 예정 식당</Text>
          {draft.restaurants.map((r, i) => (
            <View key={r.name} className="flex-row items-center justify-between rounded-2xl bg-paper px-3 py-2.5">
              <Text className="text-ink">{i + 1}. {r.name}</Text>
              <Pressable onPress={() => set({ restaurants: draft.restaurants.filter(x => x.name !== r.name) })} hitSlop={8}>
                <Text className="text-muted">✕</Text>
              </Pressable>
            </View>
          ))}
          <View className="flex-row gap-2">
            <TextInput
              value={restaurantInput}
              onChangeText={setRestaurantInput}
              onSubmitEditing={() => addRestaurant({ name: restaurantInput })}
              placeholder="식당 이름"
              placeholderTextColor="#98A2B3"
              className="flex-1 rounded-2xl border border-line bg-paper px-3 py-3 text-ink"
            />
            <Pressable onPress={() => addRestaurant({ name: restaurantInput })} className="justify-center rounded-2xl bg-ink px-4">
              <Text className="font-bold text-white">추가</Text>
            </Pressable>
          </View>
          {suggestions.length > 0 && (
            <View className="flex-row flex-wrap gap-1.5">
              {suggestions.map(s => (
                <Pressable key={s.id + s.name} onPress={() => addRestaurant({ id: s.id, name: s.name })} className="rounded-full border border-dashed border-line px-2.5 py-1">
                  <Text className="text-[12px] text-ink">+ {s.name}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View className="gap-1.5">
          <Text className="text-xs font-bold text-muted">준비물 체크리스트</Text>
          <View className="flex-row flex-wrap gap-1.5">
            {draft.checklist.map(c => (
              <Pressable
                key={c.id}
                onPress={() => set({ checklist: draft.checklist.map(x => (x.id === c.id ? { ...x, done: !x.done } : x)) })}
                onLongPress={() => set({ checklist: draft.checklist.filter(x => x.id !== c.id) })}
                className={`rounded-full border px-2.5 py-1.5 ${c.done ? 'border-sea bg-sea/10' : 'border-line bg-paper'}`}
              >
                <Text className={`text-[13px] ${c.done ? 'text-sea' : 'text-ink'}`}>{c.done ? '✓ ' : '○ '}{c.label}</Text>
              </Pressable>
            ))}
          </View>
          <View className="flex-row gap-2">
            <TextInput
              value={itemInput}
              onChangeText={setItemInput}
              onSubmitEditing={() => {
                if (!itemInput.trim()) return;
                set({ checklist: [...draft.checklist, { id: uid('c_'), label: itemInput.trim(), done: false }] });
                setItemInput('');
              }}
              placeholder="준비물 추가 (길게 눌러 삭제)"
              placeholderTextColor="#98A2B3"
              className="flex-1 rounded-2xl border border-line bg-paper px-3 py-3 text-ink"
            />
          </View>
        </View>

        {error && <Text className="text-[13px] font-semibold text-[#B3261E]">{error}</Text>}

        <View className="flex-row gap-2">
          {draft.id ? (
            <Pressable onPress={() => setDraft(blankDraft())} className="items-center justify-center rounded-2xl bg-paper px-4">
              <Text className="font-bold text-ink">취소</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={save} disabled={saving} className="flex-1 items-center rounded-2xl bg-brand py-3.5">
            <Text className="font-bold text-white">{saving ? '저장 중…' : '일정 저장하고 알림 예약'}</Text>
          </Pressable>
        </View>
        <Pressable
          onPress={async () => {
            const err = await sendTestNotification(avatarName);
            toast(err ?? '5초 뒤에 테스트 알림이 와요', err ? 'error' : 'success');
          }}
          className="items-center py-1"
        >
          <Text className="text-[13px] font-semibold text-sea">🔔 5초 뒤 테스트 알림 보내기</Text>
        </Pressable>
      </Card>
    </Screen>
  );
}
