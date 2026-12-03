import type { ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function Screen({ title, subtitle, right, children, scroll = true }: { title: string; subtitle?: string; right?: ReactNode; children: ReactNode; scroll?: boolean }) {
  const header = (
    <View className="flex-row items-end justify-between px-5 pb-3 pt-2">
      <View className="flex-1">
        <Text className="text-[26px] font-extrabold text-ink">{title}</Text>
        {subtitle ? <Text className="mt-0.5 text-[13px] text-muted">{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
  return (
    <SafeAreaView edges={['top']} className="flex-1 bg-paper">
      {header}
      {scroll ? (
        <ScrollView contentContainerClassName="px-5 pb-28 gap-4" keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
      ) : (
        <View className="flex-1">{children}</View>
      )}
    </SafeAreaView>
  );
}

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <View className={`rounded-3xl border border-line bg-card p-4 ${className}`}>{children}</View>;
}

export function ModeBadge({ live, liveText, mockText }: { live: boolean; liveText: string; mockText: string }) {
  return (
    <View className={`self-start rounded-full px-2.5 py-1 ${live ? 'bg-sea/15' : 'bg-sun/25'}`}>
      <Text className={`text-[11px] font-bold ${live ? 'text-sea' : 'text-[#8A5A00]'}`}>{live ? liveText : mockText}</Text>
    </View>
  );
}
