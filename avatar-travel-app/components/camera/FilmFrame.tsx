import { forwardRef, useMemo, type ComponentRef } from 'react';
import { Platform, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

import { AvatarStage } from '@/components/avatar/AvatarStage';
import { filmStamp } from '@/lib/date';
import type { SceneSnapshot } from '@/lib/types';

/**
 * 촬영되는 한 장: 배경 + 2D 아바타 + 빈티지 필름 색감 + 날짜 스탬프('26 11 12).
 * react-native-view-shot 이 이 View 를 그대로 캡처합니다.
 */
export const FilmFrame = forwardRef<ComponentRef<typeof View>, { scene: SceneSnapshot; width: number; date?: Date; color?: string }>(
  function FilmFrame({ scene, width, date, color }, ref) {
    const height = Math.round((width * 2) / 3);
    return (
      <View ref={ref} collapsable={false} style={{ width, height, backgroundColor: '#111' }}>
        <AvatarStage
          backdrop={scene.backdrop}
          state={scene.avatarState}
          food={scene.food}
          color={color}
          height={height}
          speech={scene.caption}
          still
          rounded={false}
        />
        <FilmFilter width={width} height={height} />
        <Text
          style={{
            position: 'absolute',
            right: width * 0.05,
            bottom: height * 0.06,
            color: '#FF8A1E',
            fontSize: Math.max(11, width * 0.045),
            fontFamily: Platform.select({ ios: 'Courier New', android: 'monospace', default: 'monospace' }),
            fontWeight: '700',
            letterSpacing: 1.5,
            textShadowColor: 'rgba(255,90,0,0.85)',
            textShadowRadius: 6,
            textShadowOffset: { width: 0, height: 0 },
          }}
        >
          {filmStamp(date)}
        </Text>
      </View>
    );
  },
);

/** 따뜻한 색 + 바랜 톤 + 비네팅 + 빛 번짐 + 입자 */
export function FilmFilter({ width, height }: { width: number; height: number }) {
  const grain = useMemo(() => {
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    return Array.from({ length: 220 }, () => ({ x: rnd() * width, y: rnd() * height, r: 0.4 + rnd() * 0.9, light: rnd() > 0.5 }));
  }, [width, height]);

  return (
    <View pointerEvents="none" style={{ position: 'absolute', left: 0, top: 0, width, height }}>
      <Svg width={width} height={height}>
        <Defs>
          <RadialGradient id="vig" cx="50%" cy="50%" r="72%">
            <Stop offset="0.55" stopColor="#000" stopOpacity="0" />
            <Stop offset="1" stopColor="#000" stopOpacity="0.55" />
          </RadialGradient>
          <LinearGradient id="leak" x1="0" y1="0" x2="1" y2="0.6">
            <Stop offset="0" stopColor="#FF6A2B" stopOpacity="0.45" />
            <Stop offset="0.35" stopColor="#FFB45C" stopOpacity="0.12" />
            <Stop offset="0.6" stopColor="#FFB45C" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} fill="#FF9A3C" opacity={0.14} />
        <Rect width={width} height={height} fill="#F3E3C3" opacity={0.12} />
        <Rect width={width} height={height} fill="#1F4D3A" opacity={0.06} />
        <Rect width={width} height={height} fill="url(#leak)" />
        <Rect width={width} height={height} fill="url(#vig)" />
        {grain.map((g, i) => (
          <Circle key={i} cx={g.x} cy={g.y} r={g.r} fill={g.light ? '#FFFFFF' : '#000000'} opacity={0.12} />
        ))}
      </Svg>
    </View>
  );
}
