import { Text, View } from 'react-native';

export function Stars({ value, size = 13, count }: { value?: number; size?: number; count?: number }) {
  if (value == null) return <Text className="text-xs text-muted">평점 없음</Text>;
  const full = Math.round(value);
  return (
    <View className="flex-row items-center gap-1">
      <Text style={{ fontSize: size, color: '#F2B134', letterSpacing: 1 }}>{'★'.repeat(full)}{'☆'.repeat(5 - full)}</Text>
      <Text className="text-xs font-semibold text-ink">{value.toFixed(1)}</Text>
      {count != null && <Text className="text-xs text-muted">({count.toLocaleString('ko-KR')})</Text>}
    </View>
  );
}
