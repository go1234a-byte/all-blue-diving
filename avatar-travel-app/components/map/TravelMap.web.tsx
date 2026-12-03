import { useMemo } from 'react';
import { Linking, Pressable, Text, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import type { TravelMapProps } from './types';

/**
 * 웹 미리보기용 간이 지도 (react-native-maps 는 웹을 지원하지 않음).
 * 핀 위치는 실제 위도·경도 비율로 배치합니다.
 */
export function TravelMap({ places, selectedId, onSelect, center }: TravelMapProps) {
  const pts = useMemo(() => {
    if (!places.length) return [];
    const lats = places.map(p => p.lat), lngs = places.map(p => p.lng);
    const [minLat, maxLat, minLng, maxLng] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
    const spanLat = Math.max(maxLat - minLat, 0.01), spanLng = Math.max(maxLng - minLng, 0.01);
    return places.map(p => ({ p, x: 0.1 + ((p.lng - minLng) / spanLng) * 0.8, y: 0.2 + (1 - (p.lat - minLat) / spanLat) * 0.65 }));
  }, [places]);

  return (
    <View className="flex-1 bg-[#E8EDE4]">
      <Svg width="100%" height="100%" style={{ position: 'absolute' }} viewBox="0 0 400 400" preserveAspectRatio="none">
        <Rect width={400} height={400} fill="#E9EEE6" />
        {[60, 140, 220, 300, 380].map(y => <Path key={`h${y}`} d={`M0 ${y} L400 ${y - 30}`} stroke="#FFFFFF" strokeWidth={7} />)}
        {[50, 130, 210, 290, 370].map(x => <Path key={`v${x}`} d={`M${x} 0 L${x + 25} 400`} stroke="#FFFFFF" strokeWidth={6} />)}
        <Path d="M0 300 C120 260 200 360 400 310 L400 400 L0 400Z" fill="#BFDDF2" />
        <Rect x={250} y={90} width={70} height={50} fill="#CFE3C4" />
      </Svg>
      {pts.map(({ p, x, y }) => (
        <Pressable key={p.id} onPress={() => onSelect(p)} style={{ position: 'absolute', left: `${x * 100}%`, top: `${y * 100}%`, transform: [{ translateX: -30 }, { translateY: -14 }] }}>
          <View className={`rounded-full border-2 border-white px-2 py-1 ${p.id === selectedId ? 'bg-brand' : 'bg-ink'}`}>
            <Text className="text-[11px] font-bold text-white" numberOfLines={1}>{p.rating ? `★ ${p.rating.toFixed(1)}` : '🍽'} {p.name.slice(0, 8)}</Text>
          </View>
        </Pressable>
      ))}
      <Pressable
        onPress={() => Linking.openURL(`https://www.google.com/maps/@${center.lat},${center.lng},14z`)}
        className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1.5"
      >
        <Text className="text-[11px] font-semibold text-ink">웹 미리보기 지도 · Google 지도에서 열기</Text>
      </Pressable>
    </View>
  );
}
