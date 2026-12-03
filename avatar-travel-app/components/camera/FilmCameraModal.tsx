import * as Haptics from 'expo-haptics';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';
import { captureRef } from 'react-native-view-shot';

import { uid } from '@/lib/date';
import type { Photo, SceneSnapshot } from '@/lib/types';
import { keepCapture } from '@/services/media';
import { useTravelStore } from '@/store/useTravelStore';

import { FilmFrame } from './FilmFrame';

interface Props {
  visible: boolean;
  onClose: () => void;
  scene: SceneSnapshot;
  placeName: string;
}

/** 빈티지 35mm 필름 카메라 촬영 화면 */
export function FilmCameraModal({ visible, onClose, scene, placeName }: Props) {
  const { width } = useWindowDimensions();
  const frameW = Math.min(width - 48, 520);
  const frameRef = useRef<ComponentRef<typeof View>>(null);
  const flash = useSharedValue(0);
  const [busy, setBusy] = useState(false);
  const [developed, setDeveloped] = useState<Photo | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const filmLeft = useTravelStore(s => s.filmLeft);
  const hasCamera = useTravelStore(s => s.hasCamera);
  const color = useTravelStore(s => s.avatarColor);
  const consumeFilmShot = useTravelStore(s => s.consumeFilmShot);
  const refundFilmShot = useTravelStore(s => s.refundFilmShot);
  const addPhoto = useTravelStore(s => s.addPhoto);

  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.value }));
  const shotScene: SceneSnapshot = { ...scene, avatarState: 'camera', caption: undefined };

  async function shoot() {
    if (busy) return;
    setMessage(null);
    if (!consumeFilmShot()) {
      setMessage(hasCamera ? '필름이 다 떨어졌어요. 상점에서 리필해 주세요.' : '카메라가 없어요. 상점에서 먼저 구매해 주세요.');
      return;
    }
    setBusy(true);
    flash.value = withSequence(withTiming(1, { duration: 70 }), withTiming(0, { duration: 520 }));
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});

    const id = uid('ph_');
    let uri: string | undefined;
    try {
      await new Promise(r => setTimeout(r, 60));
      const tmp = await captureRef(frameRef, {
        format: 'jpg',
        quality: Platform.OS === 'web' ? 0.82 : 0.92,
        result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile',
        ...(Platform.OS === 'web' ? { width: 900 } : {}),
      });
      uri = await keepCapture(tmp, id);
    } catch (e) {
      // 캡처가 안 되는 환경이면 장면 정보로 앨범에서 다시 그립니다.
      console.warn('capture failed', e);
    }
    if (!uri && Platform.OS !== 'web') {
      refundFilmShot();
      setBusy(false);
      setMessage('사진을 저장하지 못해 필름을 돌려 드렸어요. 다시 찍어 주세요.');
      return;
    }
    const photo: Photo = { id, uri, takenAt: new Date().toISOString(), placeName, scene: shotScene };
    addPhoto(photo);
    setDeveloped(photo);
    setBusy(false);
  }

  function close() {
    setDeveloped(null);
    setMessage(null);
    onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={close}>
      <View className="flex-1 justify-end bg-black/70">
        <View className="rounded-t-[32px] bg-[#23262E] px-6 pb-10 pt-5">
          <View className="mb-4 flex-row items-center justify-between">
            <View>
              <Text className="text-lg font-bold text-white">빈티지 35mm</Text>
              <Text className="text-xs text-[#AEB5C2]">{placeName}</Text>
            </View>
            <View className="flex-row items-center gap-2 rounded-full bg-black/40 px-3 py-1.5">
              <View className="h-2 w-2 rounded-full bg-film" />
              <Text className="font-mono text-sm font-bold text-film">남은 필름 {filmLeft}</Text>
            </View>
          </View>

          {/* 뷰파인더 (카메라 몸체) */}
          <View className="items-center rounded-3xl bg-[#14161B] p-3" style={{ borderWidth: 2, borderColor: '#3A3E48' }}>
            {developed ? (
              <View style={{ width: frameW, height: (frameW * 2) / 3 }}>
                {developed.uri ? (
                  <Image source={{ uri: developed.uri }} style={{ width: '100%', height: '100%' }} contentFit="cover" />
                ) : (
                  <FilmFrame scene={developed.scene} width={frameW} date={new Date(developed.takenAt)} color={color} />
                )}
              </View>
            ) : (
              <FilmFrame ref={frameRef} scene={shotScene} width={frameW} color={color} />
            )}
            <Animated.View pointerEvents="none" className="absolute inset-0 rounded-3xl bg-white" style={flashStyle} />
          </View>

          {message ? <Text className="mt-3 text-center text-sm font-semibold text-[#FFB27A]">{message}</Text> : null}

          {developed ? (
            <View className="mt-5 gap-3">
              <Text className="text-center text-base font-bold text-white">현상 완료! 내 앨범에 넣었어요 🎞️</Text>
              <View className="flex-row gap-3">
                <Pressable onPress={() => setDeveloped(null)} className="flex-1 items-center rounded-2xl bg-white/10 py-3.5">
                  <Text className="font-bold text-white">한 장 더</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    close();
                    router.push('/album');
                  }}
                  className="flex-1 items-center rounded-2xl bg-film py-3.5"
                >
                  <Text className="font-bold text-ink">앨범 보기</Text>
                </Pressable>
              </View>
            </View>
          ) : (
            <View className="mt-6 flex-row items-center justify-between">
              <Pressable onPress={close} className="w-20 items-center py-3">
                <Text className="font-semibold text-[#AEB5C2]">닫기</Text>
              </Pressable>
              <Pressable
                onPress={shoot}
                disabled={busy}
                accessibilityLabel="셔터 누르기"
                className="h-20 w-20 items-center justify-center rounded-full border-4 border-white/80 bg-white/10"
              >
                <View className={`h-14 w-14 rounded-full ${busy ? 'bg-white/40' : 'bg-film'}`} />
              </Pressable>
              <View className="w-20 items-center">
                <Text className="text-center text-[11px] text-[#AEB5C2]">한 장에{'\n'}필름 1컷</Text>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}
