import { Image } from 'expo-image';
import { useEffect, useState, type ReactNode } from 'react';
import { Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { MockBackdrop } from '@/components/scenes/MockBackdrop';
import type { AvatarState, Backdrop } from '@/lib/types';

import { Avatar2D } from './Avatar2D';
import { SpeechBubble } from './SpeechBubble';

export interface AvatarStageProps {
  backdrop: Backdrop;
  state: AvatarState;
  speech?: string;
  speechTone?: 'avatar' | 'staff';
  /** 식사 중 상 위에 올릴 음식 이모지 */
  food?: string;
  color?: string;
  height?: number;
  /** 사진 캡처용: 애니메이션 없이 고정 */
  still?: boolean;
  rounded?: boolean;
  children?: ReactNode;
}

/**
 * 실제 장소 사진(스트리트 뷰·식당 사진) 위에 2D SVG 아바타를 세우는 무대.
 * 상태별 바운스 애니메이션과 말풍선을 보여 줍니다.
 */
export function AvatarStage({
  backdrop,
  state,
  speech,
  speechTone = 'avatar',
  food,
  color,
  height = 280,
  still = false,
  rounded = true,
  children,
}: AvatarStageProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const frame = useFrame(state, still);
  const y = useSharedValue(0);
  const x = useSharedValue(0);
  const tilt = useSharedValue(0);
  const scale = useSharedValue(1);

  useEffect(() => {
    if (still) return;
    const ease = Easing.inOut(Easing.quad);
    cancelAnimation(y); cancelAnimation(x); cancelAnimation(tilt); cancelAnimation(scale);
    y.value = 0; x.value = 0; tilt.value = 0; scale.value = 1;
    if (state === 'walking') {
      y.value = withRepeat(withSequence(withTiming(-7, { duration: 180, easing: ease }), withTiming(0, { duration: 180, easing: ease })), -1);
      x.value = withRepeat(withSequence(withTiming(-14, { duration: 1400, easing: ease }), withTiming(14, { duration: 1400, easing: ease })), -1, true);
      tilt.value = withRepeat(withSequence(withTiming(-3, { duration: 360 }), withTiming(3, { duration: 360 })), -1, true);
    } else if (state === 'eating') {
      y.value = withRepeat(withSequence(withTiming(-3, { duration: 380, easing: ease }), withTiming(0, { duration: 380, easing: ease })), -1);
      scale.value = withRepeat(withSequence(withTiming(1.03, { duration: 380 }), withTiming(1, { duration: 380 })), -1);
    } else if (state === 'camera') {
      tilt.value = withRepeat(withSequence(withTiming(-4, { duration: 900, easing: ease }), withTiming(2, { duration: 900, easing: ease })), -1, true);
      y.value = withRepeat(withSequence(withTiming(-2, { duration: 900 }), withTiming(0, { duration: 900 })), -1);
    } else {
      // idle: 숨쉬기 바운스
      y.value = withRepeat(withSequence(withTiming(-5, { duration: 700, easing: ease }), withTiming(0, { duration: 700, easing: Easing.bounce })), -1);
      scale.value = withRepeat(withSequence(withTiming(1.02, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
    }
  }, [state, still, x, y, tilt, scale]);

  const avatarStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { rotate: `${tilt.value}deg` }, { scale: scale.value }],
  }));

  const avatarSize = Math.round(height * 0.6);
  const eating = state === 'eating';
  const showImage = backdrop.kind === 'image' && !imageFailed;

  return (
    <View className={`overflow-hidden bg-[#DCE6EE] ${rounded ? 'rounded-3xl' : ''}`} style={{ height, width: '100%' }} collapsable={false}>
      {/* 배경 */}
      <View className="absolute inset-0">
        {showImage ? (
          <Image
            source={{ uri: backdrop.uri }}
            style={{ width: '100%', height: '100%' }}
            contentFit="cover"
            transition={still ? 0 : 250}
            onError={() => setImageFailed(true)}
          />
        ) : (
          <MockBackdrop
            scene={backdrop.kind === 'mock' ? backdrop.scene : eating ? 'restaurant' : 'street'}
            label={backdrop.kind === 'mock' ? backdrop.label : undefined}
            tint={backdrop.kind === 'mock' ? backdrop.tint : undefined}
          />
        )}
        {/* 아바타가 잘 보이도록 아래쪽을 살짝 어둡게 */}
        <View className="absolute bottom-0 left-0 right-0" style={{ height: height * 0.35, backgroundColor: 'rgba(0,0,0,0.12)' }} />
      </View>

      {/* 아바타 + 말풍선 */}
      <View className="absolute left-0 right-0 items-center" style={{ bottom: eating ? height * 0.02 : height * 0.03 }}>
        {speech ? (
          <View style={{ marginBottom: 2 }}>
            <SpeechBubble text={speech} tone={speechTone} />
          </View>
        ) : null}
        <Animated.View style={still ? undefined : avatarStyle}>
          <Avatar2D state={state} frame={frame} color={color} size={avatarSize} />
        </Animated.View>
      </View>

      {/* 식사: 상과 음식 */}
      {eating && (
        <View className="absolute bottom-0 left-0 right-0 items-center" pointerEvents="none">
          <View style={{ width: '100%', height: height * 0.17, backgroundColor: '#B07A45', borderTopWidth: 6, borderTopColor: '#D9AE78' }} />
          {food ? (
            <View className="absolute items-center" style={{ bottom: height * 0.1 }}>
              <View className="items-center justify-center rounded-full bg-white" style={{ width: height * 0.2, height: height * 0.11, borderWidth: 2, borderColor: '#E9E2D6' }}>
                <Text style={{ fontSize: height * 0.09 }}>{food}</Text>
              </View>
            </View>
          ) : null}
        </View>
      )}

      {backdrop.kind === 'image' && backdrop.credit && !imageFailed ? (
        <Text className="absolute right-2 top-2 rounded bg-black/40 px-1.5 py-0.5 text-[10px] text-white">{backdrop.credit}</Text>
      ) : null}

      {children}
    </View>
  );
}

/** 걷기·먹기 동작용 2프레임 토글 */
function useFrame(state: AvatarState, still: boolean): 0 | 1 {
  const [frame, setFrame] = useState<0 | 1>(0);
  useEffect(() => {
    if (still || (state !== 'walking' && state !== 'eating')) {
      setFrame(0);
      return;
    }
    const id = setInterval(() => setFrame(f => (f ? 0 : 1)), state === 'walking' ? 220 : 420);
    return () => clearInterval(id);
  }, [state, still]);
  return frame;
}
