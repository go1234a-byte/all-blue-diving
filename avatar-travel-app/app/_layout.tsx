import '../global.css';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ToastHost } from '@/components/ui/Toast';
import { configureNotifications } from '@/services/notification';

export default function RootLayout() {
  useEffect(() => {
    configureNotifications();
  }, []);

  return (
    <SafeAreaProvider>
      <View className="flex-1 bg-paper">
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#F4F6F8' } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="store/[id]" options={{ animation: 'slide_from_right' }} />
        </Stack>
        <ToastHost />
      </View>
    </SafeAreaProvider>
  );
}
