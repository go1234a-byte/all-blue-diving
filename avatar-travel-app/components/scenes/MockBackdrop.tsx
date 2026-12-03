import Svg, { Circle, Defs, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { shade } from '@/components/avatar/Avatar2D';
import type { MockScene } from '@/lib/types';

/**
 * Google 사진·스트리트 뷰를 쓸 수 없을 때의 SVG 배경.
 * viewBox 400x260 을 꽉 채워(slice) 그립니다.
 */
export function MockBackdrop({ scene, label, tint = '#8C2F2F' }: { scene: MockScene; label?: string; tint?: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 260" preserveAspectRatio="xMidYMid slice">
      {scene === 'street' ? <Street label={label} tint={tint} /> : scene === 'cafe' ? <Cafe label={label} tint={tint} /> : <Restaurant label={label} tint={tint} />}
    </Svg>
  );
}

const short = (s?: string, n = 16) => (s && s.length > n ? `${s.slice(0, n)}…` : s ?? '');

function Street({ label, tint }: { label?: string; tint: string }) {
  return (
    <G>
      <Defs>
        <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#7DB9E8" />
          <Stop offset="1" stopColor="#DCEEFA" />
        </LinearGradient>
      </Defs>
      <Rect width={400} height={260} fill="url(#sky)" />
      <Circle cx={330} cy={46} r={20} fill="#FFE59A" />
      <Path d="M40 40 q16 -14 32 0 q14 -4 18 8 h-56 q-4 -10 6 -8z" fill="#FFFFFF" opacity={0.9} />
      <Path d="M210 30 q18 -16 36 0 q16 -4 20 9 h-62 q-4 -11 6 -9z" fill="#FFFFFF" opacity={0.85} />
      {/* 먼 건물 */}
      <G fill="#A9B8C9">
        <Rect x={0} y={90} width={60} height={120} />
        <Rect x={64} y={70} width={48} height={140} />
        <Rect x={300} y={80} width={52} height={130} />
        <Rect x={356} y={100} width={44} height={110} />
      </G>
      {/* 창문 */}
      <G fill="#DCE6F0">
        {[0, 1, 2, 3, 4].map(r => [0, 1, 2].map(c => <Rect key={`w${r}${c}`} x={70 + c * 14} y={82 + r * 22} width={8} height={12} />))}
        {[0, 1, 2, 3].map(r => [0, 1, 2].map(c => <Rect key={`v${r}${c}`} x={308 + c * 14} y={94 + r * 24} width={8} height={12} />))}
      </G>
      {/* 가게 */}
      <Rect x={120} y={86} width={170} height={124} fill={shade(tint, -0.15)} />
      <Rect x={112} y={118} width={186} height={14} fill="#1F2A44" />
      <Rect x={132} y={92} width={146} height={22} rx={3} fill="#F7EFE0" />
      <SvgText x={205} y={108} fontSize={12} fontWeight="700" fill="#2A1C14" textAnchor="middle">{short(label, 15)}</SvgText>
      <Rect x={134} y={136} width={142} height={74} fill="#F6DFB0" />
      {[0, 1, 2, 3].map(i => (
        <Rect key={`n${i}`} x={136 + i * 35} y={136} width={33} height={30} fill="#1E2D4F" />
      ))}
      <Circle cx={118} cy={146} r={8} fill="#D8402F" />
      <Circle cx={292} cy={146} r={8} fill="#D8402F" />
      {/* 길 */}
      <Rect x={0} y={208} width={400} height={52} fill="#9AA2AB" />
      <Rect x={0} y={206} width={400} height={6} fill="#C9CED3" />
      <G stroke="#FFFFFF" strokeWidth={3} opacity={0.6}>
        {[0, 1, 2, 3, 4, 5].map(i => <Path key={`l${i}`} d={`M${i * 76} 238 h40`} />)}
      </G>
      <SvgText x={392} y={252} fontSize={8} fill="#FFFFFF" opacity={0.85} textAnchor="end">예시 배경 · Street View 키를 넣으면 실제 거리</SvgText>
    </G>
  );
}

function Restaurant({ label, tint }: { label?: string; tint: string }) {
  return (
    <G>
      <Rect width={400} height={260} fill={shade(tint, 0.55)} />
      <Rect width={400} height={260} fill="#C99A63" opacity={0.55} />
      {/* 나무 벽 결 */}
      <G stroke="#9A7046" strokeWidth={1.4} opacity={0.4}>
        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => <Path key={i} d={`M${i * 40} 0 v190`} />)}
      </G>
      {/* 메뉴 쪽지 */}
      {[0, 1, 2, 3, 4, 5].map(i => (
        <G key={`m${i}`}>
          <Rect x={22 + i * 30} y={18} width={22} height={70} fill="#F7EFE0" />
          {[0, 1, 2, 3].map(j => <Rect key={j} x={30 + i * 30} y={26 + j * 14} width={6} height={9} fill="#2A1C14" />)}
        </G>
      ))}
      {/* 노렌 */}
      <G>
        {[0, 1, 2].map(i => <Rect key={`r${i}`} x={232 + i * 46} y={14} width={44} height={70} fill={tint} />)}
        <SvgText x={301} y={56} fontSize={14} fontWeight="700" fill="#FFFFFF" textAnchor="middle">{short(label, 8)}</SvgText>
      </G>
      {/* 등불 */}
      <Path d="M200 20 q12 0 12 18 q0 18 -12 18 q-12 0 -12 -18 q0 -18 12 -18z" fill="#E0533D" />
      <Circle cx={200} cy={38} r={30} fill="#FFB36B" opacity={0.18} />
      {/* 카운터 */}
      <Rect x={0} y={190} width={400} height={18} fill="#E6C99A" />
      <Rect x={0} y={208} width={400} height={52} fill="#8C6239" />
      <SvgText x={392} y={252} fontSize={8} fill="#FFFFFF" opacity={0.85} textAnchor="end">예시 배경 · Places 키를 넣으면 실제 가게 사진</SvgText>
    </G>
  );
}

function Cafe({ label, tint }: { label?: string; tint: string }) {
  return (
    <G>
      <Rect width={400} height={260} fill="#EFE6D8" />
      {/* 큰 창 */}
      <Rect x={190} y={20} width={190} height={150} fill="#BFE0F5" />
      <Rect x={190} y={120} width={190} height={50} fill="#9FB6C8" />
      <Path d="M190 20 h190 v150 h-190z M285 20 v150 M190 95 h190" stroke="#5B4636" strokeWidth={6} fill="none" />
      {/* 선반과 화분 */}
      <Rect x={20} y={80} width={140} height={6} fill="#8A6A4A" />
      <Rect x={20} y={130} width={140} height={6} fill="#8A6A4A" />
      <Circle cx={50} cy={64} r={16} fill="#5F8A5A" />
      <Rect x={42} y={66} width={16} height={14} fill="#B5755A" />
      <Rect x={84} y={60} width={18} height={20} rx={3} fill={tint} />
      <Rect x={110} y={66} width={14} height={14} rx={3} fill="#F2C14E" />
      <Rect x={40} y={108} width={30} height={22} rx={3} fill="#E9D7BE" />
      <Rect x={84} y={112} width={22} height={18} rx={3} fill={shade(tint, 0.3)} />
      <SvgText x={90} y={168} fontSize={13} fontWeight="700" fill="#5B4636" textAnchor="middle">{short(label, 14)}</SvgText>
      {/* 테이블 */}
      <Rect x={0} y={190} width={400} height={18} fill="#B48A63" />
      <Rect x={0} y={208} width={400} height={52} fill="#7A5A3E" />
      <SvgText x={392} y={252} fontSize={8} fill="#FFFFFF" opacity={0.85} textAnchor="end">예시 배경 · Places 키를 넣으면 실제 가게 사진</SvgText>
    </G>
  );
}
