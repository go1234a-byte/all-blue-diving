import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AvatarStage } from '@/components/avatar/AvatarStage';
import { FilmButton } from '@/components/camera/FilmButton';
import { TravelMap } from '@/components/map/TravelMap';
import { ModeBadge } from '@/components/ui/Screen';
import { Stars } from '@/components/ui/Stars';
import { MOCK_CITIES } from '@/lib/mockData';
import type { AvatarState, Backdrop, Place } from '@/lib/types';
import { googleEnabled, rememberPlace, searchPlaces, streetBackdrop } from '@/services/places';
import { useTravelStore } from '@/store/useTravelStore';

export default function MapScreen() {
  const [query, setQuery] = useState('도쿄 라멘');
  const [places, setPlaces] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();
  const [selected, setSelected] = useState<Place | null>(null);
  const [backdrop, setBackdrop] = useState<Backdrop | null>(null);
  const [avatarState, setAvatarState] = useState<AvatarState>('walking');
  const [center, setCenter] = useState(MOCK_CITIES[0]);

  const avatarName = useTravelStore(s => s.avatarName);
  const color = useTravelStore(s => s.avatarColor);
  const remember = useTravelStore(s => s.rememberPlace);

  const run = useCallback(async (q: string) => {
    setLoading(true);
    setSelected(null);
    const city = MOCK_CITIES.find(c => q.includes(c.name));
    if (city) setCenter(city);
    const res = await searchPlaces(q, city);
    setPlaces(res.places);
    setNotice(res.notice);
    setLoading(false);
  }, []);

  useEffect(() => {
    run('도쿄 라멘');
  }, [run]);

  const select = useCallback(
    async (p: Place) => {
      setSelected(p);
      rememberPlace(p);
      remember({ id: p.id, name: p.name, city: p.city });
      setBackdrop(null);
      setAvatarState('walking');
      setBackdrop(await streetBackdrop(p));
    },
    [remember],
  );

  // 가게 앞까지 걸어가서 멈추기
  useEffect(() => {
    if (!selected || !backdrop) return;
    setAvatarState('walking');
    const t = setTimeout(() => setAvatarState('idle'), 2600);
    return () => clearTimeout(t);
  }, [selected, backdrop]);

  const speech = selected
    ? avatarState === 'walking'
      ? `${selected.name}(으)로 가는 중…`
      : `도착! ${selected.rating && selected.rating >= 4.3 ? '평점이 높아서 기대돼!' : '들어가 볼까?'}`
    : undefined;

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-paper">
      {/* 검색 */}
      <View className="gap-2 px-4 pb-2 pt-1">
        <View className="flex-row items-center gap-2">
          <View className="flex-1 flex-row items-center rounded-2xl border border-line bg-white px-3">
            <Text className="mr-1 text-base">🔎</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => run(query)}
              returnKeyType="search"
              placeholder="도시나 식당 검색 (예: 오사카 쿠시카츠)"
              placeholderTextColor="#98A2B3"
              className="flex-1 py-3 text-[15px] text-ink"
            />
          </View>
          <Pressable onPress={() => run(query)} className="rounded-2xl bg-ink px-4 py-3">
            <Text className="font-bold text-white">검색</Text>
          </Pressable>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
          {MOCK_CITIES.map(c => (
            <Pressable
              key={c.name}
              onPress={() => {
                const q = `${c.name} 맛집`;
                setQuery(q);
                run(q);
              }}
              className="rounded-full border border-line bg-white px-3.5 py-1.5"
            >
              <Text className="text-[13px] font-semibold text-ink">{c.name}</Text>
            </Pressable>
          ))}
          <ModeBadge live={googleEnabled()} liveText="Google Places 실데이터" mockText="예시 데이터 (Google 키 없음)" />
        </ScrollView>
        {notice ? <Text className="text-xs text-[#8A5A00]">{notice}</Text> : null}
      </View>

      {/* 지도 */}
      <View className="mx-4 overflow-hidden rounded-3xl border border-line" style={{ height: selected ? 200 : 300 }}>
        <TravelMap places={places} selectedId={selected?.id} onSelect={select} center={center} />
        {loading && (
          <View className="absolute inset-0 items-center justify-center bg-white/50">
            <ActivityIndicator />
          </View>
        )}
      </View>

      <ScrollView contentContainerClassName="px-4 pb-28 pt-3 gap-3">
        {selected ? (
          <>
            {backdrop ? (
              <AvatarStage backdrop={backdrop} state={avatarState} speech={speech} color={color} height={250} />
            ) : (
              <View className="h-[250px] items-center justify-center rounded-3xl bg-white">
                <ActivityIndicator />
                <Text className="mt-2 text-xs text-muted">스트리트 뷰 불러오는 중</Text>
              </View>
            )}

            <View className="gap-2 rounded-3xl border border-line bg-white p-4">
              <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1">
                  <Text className="text-lg font-extrabold text-ink">{selected.name}</Text>
                  <Text className="text-xs text-muted">{selected.category} · {selected.address}</Text>
                </View>
                <Pressable onPress={() => setSelected(null)} hitSlop={10}>
                  <Text className="text-muted">✕</Text>
                </Pressable>
              </View>
              <Stars value={selected.rating} count={selected.ratingCount} />
              {selected.reviews.slice(0, 2).map((r, i) => (
                <View key={i} className="rounded-2xl bg-paper p-3">
                  <Text className="text-[11px] font-semibold text-muted">
                    {r.author} · {'★'.repeat(Math.round(r.rating))}{r.when ? ` · ${r.when}` : ''}{selected.source === 'mock' ? ' · 예시 리뷰' : ''}
                  </Text>
                  <Text className="mt-1 text-[13px] leading-5 text-ink" numberOfLines={3}>{r.text}</Text>
                </View>
              ))}
              <View className="mt-1 flex-row gap-2">
                <Pressable
                  onPress={() => router.push({ pathname: '/store/[id]', params: { id: selected.id } })}
                  className="flex-1 items-center justify-center rounded-2xl bg-brand py-3"
                >
                  <Text className="font-bold text-white">🚪 가게 들어가기</Text>
                </Pressable>
                <View className="flex-1">
                  <FilmButton
                    compact
                    placeName={selected.name}
                    scene={{ backdrop: backdrop ?? { kind: 'mock', scene: 'street', label: selected.name, tint: selected.tint }, avatarState: 'camera' }}
                  />
                </View>
              </View>
            </View>
          </>
        ) : (
          <>
            <Text className="px-1 text-sm font-bold text-muted">
              {loading ? '찾는 중…' : `${places.length}곳 · 핀이나 카드를 누르면 ${avatarName}가 가게 앞까지 걸어가요`}
            </Text>
            {places.map(p => (
              <Pressable key={p.id} onPress={() => select(p)} className="flex-row items-center gap-3 rounded-2xl border border-line bg-white p-3 active:bg-[#F0F3F6]">
                <View className="h-12 w-12 items-center justify-center rounded-xl" style={{ backgroundColor: (p.tint ?? '#1E8A8A') + '22' }}>
                  <Text className="text-xl">{p.mockScene === 'cafe' ? '☕' : '🍜'}</Text>
                </View>
                <View className="flex-1">
                  <Text className="font-bold text-ink" numberOfLines={1}>{p.name}</Text>
                  <Text className="text-xs text-muted" numberOfLines={1}>{p.city} · {p.category}</Text>
                  <Stars value={p.rating} count={p.ratingCount} size={11} />
                </View>
              </Pressable>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
