import Svg, { Circle, Path, Rect } from 'react-native-svg';

export type TabIconName = 'map' | 'planner' | 'shop' | 'album';

export function TabIcon({ name, color, size = 24 }: { name: TabIconName; color: string; size?: number }) {
  const p = { stroke: color, strokeWidth: 2, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === 'map' && (
        <>
          <Path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z" {...p} />
          <Path d="M9 4v14M15 6v14" {...p} />
        </>
      )}
      {name === 'planner' && (
        <>
          <Rect x={3} y={5} width={18} height={16} rx={3} {...p} />
          <Path d="M8 3v4M16 3v4M3 10h18M8 14h3M8 17h6" {...p} />
        </>
      )}
      {name === 'shop' && (
        <>
          <Path d="M4 8h16l-1.5 12h-13z" {...p} />
          <Path d="M9 8V6a3 3 0 0 1 6 0v2" {...p} />
        </>
      )}
      {name === 'album' && (
        <>
          <Rect x={3} y={6} width={18} height={14} rx={3} {...p} />
          <Circle cx={12} cy={13} r={3.5} {...p} />
          <Path d="M8 6l1.5-2h5L16 6" {...p} />
        </>
      )}
    </Svg>
  );
}
