import Svg, { Circle, Ellipse, G, Line, Path, Rect } from 'react-native-svg';

import type { AvatarState } from '@/lib/types';

/**
 * 이미지 파일 없이 SVG 로만 그린 2D 여행자 아바타.
 * state 별로 표정과 소품이 바뀌고, frame(0/1)으로 걷기·씹기 동작을 번갈아 그립니다.
 */
export interface Avatar2DProps {
  state: AvatarState;
  frame?: 0 | 1;
  color?: string;
  size?: number;
  /** 식사 중 젓가락 끝에 들 음식 색 */
  biteColor?: string;
}

const SKIN = '#F8D3B4';
const SKIN_SHADE = '#EDBB97';
const HAIR = '#2B2233';
const PANTS = '#2F3A50';
const OUTLINE = '#1B2236';

export function Avatar2D({ state, frame = 0, color = '#E4572E', size = 160, biteColor = '#F2C14E' }: Avatar2DProps) {
  const w = size * (120 / 170);
  const walking = state === 'walking';
  const eating = state === 'eating';
  const camera = state === 'camera';

  // 다리 (걷기: 프레임마다 앞뒤 교차)
  const legA = walking ? (frame ? 'M52 128 L44 156' : 'M52 128 L60 156') : 'M52 128 L51 157';
  const legB = walking ? (frame ? 'M68 128 L76 156' : 'M68 128 L60 156') : 'M68 128 L69 157';
  const footA = walking ? (frame ? 44 : 60) : 51;
  const footB = walking ? (frame ? 76 : 60) : 69;

  return (
    <Svg width={w} height={size} viewBox="0 0 120 170">
      {/* 그림자 */}
      <Ellipse cx={60} cy={163} rx={30} ry={5} fill="rgba(0,0,0,0.18)" />

      {/* 다리 */}
      <G stroke={PANTS} strokeWidth={10} strokeLinecap="round">
        <Path d={legA} />
        <Path d={legB} />
      </G>
      <Ellipse cx={footA} cy={158} rx={8} ry={4.5} fill={OUTLINE} />
      <Ellipse cx={footB} cy={158} rx={8} ry={4.5} fill={OUTLINE} />

      {/* 백팩 */}
      <Rect x={26} y={86} width={16} height={34} rx={6} fill={shade(color, -0.35)} />

      {/* 몸통 */}
      <Rect x={36} y={82} width={48} height={50} rx={18} fill={color} />
      <Path d="M44 86 L52 100 L60 88 L68 100 L76 86" stroke="#FFFFFF" strokeOpacity={0.55} strokeWidth={3} fill="none" strokeLinejoin="round" />
      <Line x1={42} y1={88} x2={36} y2={118} stroke={shade(color, -0.35)} strokeWidth={4} strokeLinecap="round" />

      {/* 팔 */}
      <G stroke={color} strokeWidth={9} strokeLinecap="round" fill="none">
        {camera ? (
          <>
            <Path d="M40 94 Q34 80 46 70" />
            <Path d="M80 94 Q88 80 76 70" />
          </>
        ) : eating ? (
          <>
            <Path d="M40 94 Q30 110 38 120" />
            <Path d={frame ? 'M80 94 Q92 80 78 70' : 'M80 94 Q94 104 86 116'} />
          </>
        ) : walking ? (
          <>
            <Path d={frame ? 'M40 94 L30 116' : 'M40 94 L46 120'} />
            <Path d={frame ? 'M80 94 L74 120' : 'M80 94 L90 116'} />
          </>
        ) : (
          <>
            <Path d="M40 94 Q30 106 33 120" />
            <Path d="M80 94 Q92 104 90 118" />
          </>
        )}
      </G>
      {/* 손 */}
      {camera ? (
        <>
          <Circle cx={46} cy={70} r={5} fill={SKIN} />
          <Circle cx={76} cy={70} r={5} fill={SKIN} />
        </>
      ) : eating ? (
        <>
          <Circle cx={38} cy={121} r={5} fill={SKIN} />
          <Circle cx={frame ? 78 : 86} cy={frame ? 70 : 117} r={5} fill={SKIN} />
          {/* 젓가락 + 한 입 */}
          <G stroke="#B07D46" strokeWidth={2.4} strokeLinecap="round">
            <Line x1={frame ? 78 : 86} y1={frame ? 70 : 117} x2={frame ? 66 : 100} y2={frame ? 60 : 100} />
            <Line x1={frame ? 80 : 88} y1={frame ? 72 : 119} x2={frame ? 69 : 104} y2={frame ? 62 : 104} />
          </G>
          <Circle cx={frame ? 66 : 101} cy={frame ? 61 : 101} r={3.5} fill={biteColor} />
        </>
      ) : (
        <>
          <Circle cx={walking ? (frame ? 30 : 46) : 33} cy={walking ? (frame ? 117 : 121) : 121} r={5} fill={SKIN} />
          <Circle cx={walking ? (frame ? 74 : 90) : 90} cy={walking ? (frame ? 121 : 117) : 119} r={5} fill={SKIN} />
        </>
      )}

      {/* 머리 */}
      <Circle cx={60} cy={52} r={30} fill={SKIN} />
      <Ellipse cx={60} cy={76} rx={14} ry={4} fill={SKIN_SHADE} opacity={0.5} />
      {/* 머리카락 + 앞머리 */}
      <Path d="M30 50 Q30 20 60 20 Q90 20 90 50 Q84 36 70 34 Q64 42 50 40 Q40 40 34 52 Z" fill={HAIR} />
      {/* 모자 챙 대신 여행용 헤어핀 */}
      <Circle cx={80} cy={34} r={4} fill={color} />

      {/* 표정 */}
      <Face state={state} frame={frame} />

      {/* 볼 */}
      <Circle cx={42} cy={60} r={5} fill="#F28C8C" opacity={0.45} />
      <Circle cx={78} cy={60} r={5} fill="#F28C8C" opacity={0.45} />

      {/* 카메라 소품 */}
      {camera && (
        <G>
          <Rect x={42} y={58} width={36} height={22} rx={4} fill="#C9CED6" stroke={OUTLINE} strokeWidth={2} />
          <Rect x={42} y={58} width={36} height={6} rx={2} fill="#3A3F4B" />
          <Circle cx={60} cy={70} r={7} fill="#2B2F3A" stroke="#E8EBF0" strokeWidth={2} />
          <Circle cx={62} cy={68} r={2} fill="#9FC6FF" />
          <Rect x={70} y={53} width={6} height={5} rx={1} fill="#3A3F4B" />
        </G>
      )}
    </Svg>
  );
}

function Face({ state, frame }: { state: AvatarState; frame: 0 | 1 }) {
  const stroke = { stroke: OUTLINE, strokeWidth: 2.6, strokeLinecap: 'round' as const, fill: 'none' };
  switch (state) {
    case 'eating':
      return (
        <G>
          {/* 행복하게 감은 눈 ^ ^ */}
          <Path d="M44 50 Q49 44 54 50" {...stroke} />
          <Path d="M66 50 Q71 44 76 50" {...stroke} />
          {frame ? <Ellipse cx={60} cy={63} rx={6} ry={5} fill="#7A3B3B" /> : <Path d="M54 62 Q60 66 66 62" {...stroke} />}
        </G>
      );
    case 'camera':
      return (
        <G>
          <Path d="M44 49 L54 49" {...stroke} />
          <Path d="M54 64 Q60 69 66 64" {...stroke} />
        </G>
      );
    case 'walking':
      return (
        <G>
          <Circle cx={49} cy={50} r={3.4} fill={OUTLINE} />
          <Circle cx={71} cy={50} r={3.4} fill={OUTLINE} />
          <Circle cx={50} cy={48.8} r={1.1} fill="#FFFFFF" />
          <Circle cx={72} cy={48.8} r={1.1} fill="#FFFFFF" />
          <Path d="M55 62 Q60 66 65 62" {...stroke} />
        </G>
      );
    default:
      return (
        <G>
          <Circle cx={49} cy={50} r={3.6} fill={OUTLINE} />
          <Circle cx={71} cy={50} r={3.6} fill={OUTLINE} />
          <Circle cx={50.2} cy={48.6} r={1.2} fill="#FFFFFF" />
          <Circle cx={72.2} cy={48.6} r={1.2} fill="#FFFFFF" />
          <Path d="M53 61 Q60 68 67 61" {...stroke} />
        </G>
      );
  }
}

/** 색을 밝게(+)/어둡게(-) */
export function shade(hex: string, amt: number): string {
  const n = parseInt(hex.replace('#', ''), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, '0')}`;
}
