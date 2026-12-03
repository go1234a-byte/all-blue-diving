import { Tabs } from 'expo-router';

import { TabIcon, type TabIconName } from '@/components/ui/TabIcon';

const TABS: { name: TabIconName; title: string }[] = [
  { name: 'map', title: '여행 지도' },
  { name: 'planner', title: '일정' },
  { name: 'shop', title: '상점' },
  { name: 'album', title: '내 앨범' },
];

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#E4572E',
        tabBarInactiveTintColor: '#8A94A6',
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
        tabBarStyle: { borderTopColor: '#DFE4EA', backgroundColor: '#FFFFFF' },
      }}
    >
      {TABS.map(t => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{ title: t.title, tabBarIcon: ({ color }) => <TabIcon name={t.name} color={String(color)} /> }}
        />
      ))}
    </Tabs>
  );
}
