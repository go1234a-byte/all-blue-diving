import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AvatarStage } from '@/components/avatar/AvatarStage';
import { FilmButton } from '@/components/camera/FilmButton';
import { toast } from '@/components/ui/Toast';
import { Stars } from '@/components/ui/Stars';
import { uid } from '@/lib/date';
import type { AiSource, AvatarState, DiaryEntry, MenuItem, OrderLine, Place } from '@/lib/types';
import { fetchDiary, fetchMenus, fetchOrder, SOURCE_LABEL } from '@/services/ai';
import { getPlace, interiorBackdrop } from '@/services/places';
import { useTravelStore } from '@/store/useTravelStore';

type Phase = 'enter' | 'menu' | 'ordering' | 'waiting' | 'eating' | 'diary';

const MOOD_EMOJI: Record<DiaryEntry['mood'], string> = { happy: '😊', wow: '🤩', cozy: '🥰', full: '😋' };

export default function StoreScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [place, setPlace] = useState<Place | null | undefined>(undefined);
  const [phase, setPhase] = useState<Phase>('enter');
  const [menus, setMenus] = useState<MenuItem[] | null>(null);
  const [menuSource, setMenuSource] = useState<AiSource | null>(null);
  const [chosen, setChosen] = useState<MenuItem | null>(null);
  const [lines, setLines] = useState<OrderLine[]>([]);
  const [shown, setShown] = useState(0);
  const [entry, setEntry] = useState<DiaryEntry | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const avatarName = useTravelStore(s => s.avatarName);
  const color = useTravelStore(s => s.avatarColor);
  const addDiary = useTravelStore(s => s.addDiary);

  useEffect(() => {
    getPlace(String(id)).then(p => setPlace(p));
    return () => timers.current.forEach(clearTimeout);
  }, [id]);

  // 입장 → 메뉴 추천 불러오기
  useEffect(() => {
    if (!place) return;
    let alive = true;
    setPhase('enter');
    const t = setTimeout(() => alive && setPhase('menu'), 1600);
    fetchMenus(place).then(r => {
      if (!alive) return;
      setMenus(r.menus);
      setMenuSource(r.source);
    });
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [place]);

  const backdrop = useMemo(() => (place ? interiorBackdrop(place) : null), [place]);

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));

  async function order(menu: MenuItem) {
    if (!place) return;
    setChosen(menu);
    setPhase('ordering');
    setLines([]);
    setShown(0);
    const [o, d] = [fetchOrder(place, menu, avatarName), fetchDiary(place, menu)];
    const { lines: ls } = await o;
    setLines(ls);
    // 대사를 한 줄씩
    ls.forEach((_, i) => later(900 * (i + 1), () => setShown(i + 1)));
    const talkEnd = 900 * (ls.length + 1);
    later(talkEnd, () => setPhase('waiting'));
    later(talkEnd + 2400, () => setPhase('eating'));
    const { diary, source } = await d;
    later(talkEnd + 7600, () => {
      const e: DiaryEntry = {
        ...diary,
        id: uid('dy_'),
        placeId: place.id,
        placeName: place.name,
        city: place.city,
        menu: menu.name,
        emoji: menu.emoji,
        createdAt: new Date().toISOString(),
        source,
      };
      addDiary(e);
      setEntry(e);
      setPhase('diary');
      toast('여행 일기에 한 줄 남겼어요 ✍️', 'success');
    });
  }

  function again() {
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setChosen(null);
    setEntry(null);
    setLines([]);
    setPhase('menu');
  }

  if (place === undefined) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-paper">
        <ActivityIndicator />
      </SafeAreaView>
    );
  }
  if (!place || !backdrop) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center gap-3 bg-paper p-6">
        <Text className="text-lg font-bold text-ink">가게 정보를 찾지 못했어요</Text>
        <Pressable onPress={() => router.back()} className="rounded-2xl bg-ink px-5 py-3">
          <Text className="font-bold text-white">지도로 돌아가기</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const staffLine = phase === 'ordering' && shown > 0 ? lines[shown - 1] : null;
  const avatarState: AvatarState = phase === 'eating' ? 'eating' : 'idle';
  const speech =
    phase === 'enter' ? `안녕하세요~ ${place.name} 맞죠?` :
    phase === 'menu' ? (menus ? '뭐 먹을지 골라 줘!' : '리뷰 읽어 보는 중…') :
    phase === 'ordering' ? (staffLine ? `${staffLine.speaker === 'staff' ? '👩‍🍳 ' : ''}${staffLine.text}` : '저기요~') :
    phase === 'waiting' ? '두근두근… 냄새 너무 좋다' :
    phase === 'eating' ? '냠냠! 진짜 맛있어!' :
    entry ? `${MOOD_EMOJI[entry.mood]} 잘 먹었습니다!` : undefined;

  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-paper">
      <View className="flex-row items-center justify-between px-4 pb-2 pt-1">
        <Pressable onPress={() => router.back()} hitSlop={12} className="rounded-full bg-white px-3 py-2">
          <Text className="font-bold text-ink">← 지도</Text>
        </Pressable>
        <Text className="flex-1 px-3 text-center font-extrabold text-ink" numberOfLines={1}>{place.name}</Text>
        <View style={{ width: 64 }} />
      </View>

      <ScrollView contentContainerClassName="px-4 pb-24 gap-3">
        <AvatarStage
          backdrop={backdrop}
          state={avatarState}
          speech={speech}
          speechTone={staffLine?.speaker === 'staff' ? 'staff' : 'avatar'}
          food={phase === 'eating' || phase === 'diary' ? chosen?.emoji : undefined}
          color={color}
          height={300}
        />

        <View className="flex-row items-center justify-between">
          <Stars value={place.rating} count={place.ratingCount} />
          <View style={{ width: 150 }}>
            <FilmButton
              compact
              placeName={place.name}
              scene={{ backdrop, avatarState: phase === 'eating' || phase === 'diary' ? 'eating' : 'camera', food: chosen?.emoji }}
            />
          </View>
        </View>

        {/* 메뉴 추천 */}
        {phase === 'menu' && (
          <View className="gap-2.5">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-extrabold text-ink">리뷰로 고른 추천 메뉴</Text>
              {menuSource && <Text className="text-[11px] text-muted">{SOURCE_LABEL[menuSource]}</Text>}
            </View>
            {!menus ? (
              <View className="items-center rounded-3xl bg-white p-6">
                <ActivityIndicator />
                <Text className="mt-2 text-xs text-muted">리뷰 {place.reviews.length}개를 읽고 메뉴를 고르는 중…</Text>
              </View>
            ) : (
              menus.map((m, i) => (
                <Animated.View key={m.name} entering={FadeInDown.delay(i * 90)}>
                  <Pressable onPress={() => order(m)} className="flex-row gap-3 rounded-3xl border border-line bg-white p-4 active:bg-[#FFF4EE]">
                    <View className="h-14 w-14 items-center justify-center rounded-2xl bg-paper">
                      <Text className="text-3xl">{m.emoji}</Text>
                    </View>
                    <View className="flex-1 gap-0.5">
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="flex-1 font-extrabold text-ink">{m.name}</Text>
                        <Text className="font-bold text-brand">{m.price}</Text>
                      </View>
                      <Text className="text-[13px] text-ink">{m.description}</Text>
                      <Text className="text-[12px] text-muted">💬 {m.reason}</Text>
                    </View>
                  </Pressable>
                </Animated.View>
              ))
            )}
          </View>
        )}

        {/* 주문 대화 */}
        {(phase === 'ordering' || phase === 'waiting' || phase === 'eating') && (
          <View className="gap-2 rounded-3xl border border-line bg-white p-4">
            <Text className="text-sm font-bold text-muted">주문 · {chosen?.emoji} {chosen?.name}</Text>
            {lines.length === 0 && <ActivityIndicator />}
            {lines.slice(0, shown).map((l, i) => (
              <Animated.View key={i} entering={FadeInDown} className={`max-w-[85%] rounded-2xl px-3 py-2 ${l.speaker === 'avatar' ? 'self-end bg-brand' : 'self-start bg-paper'}`}>
                <Text className={`text-[14px] ${l.speaker === 'avatar' ? 'text-white' : 'text-ink'}`}>{l.text}</Text>
              </Animated.View>
            ))}
            {phase === 'waiting' && <Text className="text-center text-sm text-muted">🍳 음식이 나오는 중…</Text>}
            {phase === 'eating' && <Text className="text-center text-sm font-semibold text-ink">{chosen?.emoji} 나왔다! {avatarName}가 먹는 중…</Text>}
          </View>
        )}

        {/* 여행 일기 */}
        {phase === 'diary' && entry && (
          <Animated.View entering={FadeInDown} className="gap-2 rounded-3xl border border-line bg-white p-5">
            <Text className="text-xs font-bold text-muted">오늘의 여행 일기 · {SOURCE_LABEL[entry.source]}</Text>
            <Text className="text-lg font-extrabold text-ink">{entry.emoji} {entry.title}</Text>
            <Text style={{ color: '#F2B134', fontSize: 18 }}>{'★'.repeat(entry.taste)}{'☆'.repeat(5 - entry.taste)}</Text>
            <Text className="text-[15px] leading-6 text-ink">"{entry.diary}"</Text>
            <View className="mt-2 flex-row gap-2">
              <Pressable onPress={again} className="flex-1 items-center rounded-2xl bg-paper py-3">
                <Text className="font-bold text-ink">다른 메뉴도 먹기</Text>
              </Pressable>
              <Pressable onPress={() => router.push('/album')} className="flex-1 items-center rounded-2xl bg-ink py-3">
                <Text className="font-bold text-white">일기 보기</Text>
              </Pressable>
            </View>
          </Animated.View>
        )}

        {phase === 'enter' && (
          <View className="items-center rounded-3xl bg-white p-5">
            <Text className="text-sm text-muted">{avatarName}가 자리에 앉는 중…</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
