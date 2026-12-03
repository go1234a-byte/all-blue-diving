import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { SceneSnapshot } from '@/lib/types';
import { useTravelStore } from '@/store/useTravelStore';

import { FilmCameraModal } from './FilmCameraModal';

/**
 * '필름 찍기' 버튼. 카메라 보유 + 필름이 남았을 때만 활성화됩니다.
 */
export function FilmButton({ scene, placeName, compact = false }: { scene: SceneSnapshot; placeName: string; compact?: boolean }) {
  const hasCamera = useTravelStore(s => s.hasCamera);
  const filmLeft = useTravelStore(s => s.filmLeft);
  const [open, setOpen] = useState(false);
  const enabled = hasCamera && filmLeft > 0;
  const reason = !hasCamera ? '상점에서 카메라를 사면 찍을 수 있어요' : filmLeft <= 0 ? '필름을 리필해 주세요' : `남은 필름 ${filmLeft}컷`;

  return (
    <View className={compact ? '' : 'gap-1'}>
      <Pressable
        onPress={() => (enabled ? setOpen(true) : router.push('/shop'))}
        accessibilityState={{ disabled: !enabled }}
        className={`flex-row items-center justify-center gap-2 rounded-2xl px-4 py-3 ${enabled ? 'bg-ink' : 'bg-[#D7DCE3]'}`}
      >
        <Text className="text-base">📷</Text>
        <Text className={`font-bold ${enabled ? 'text-white' : 'text-muted'}`}>필름 찍기{enabled ? ` · ${filmLeft}` : ''}</Text>
      </Pressable>
      {!compact && <Text className="text-center text-[11px] text-muted">{reason}</Text>}
      {(enabled || open) && <FilmCameraModal visible={open} onClose={() => setOpen(false)} scene={scene} placeName={placeName} />}
    </View>
  );
}
