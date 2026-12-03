import { useEffect } from 'react';
import { Text } from 'react-native';
import Animated, { FadeInUp, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

/** 웹·네이티브 모두에서 동작하는 간단한 알림 (RN Alert 은 웹에서 동작하지 않음) */
interface ToastState {
  message: string | null;
  tone: 'info' | 'error' | 'success';
  key: number;
  show: (message: string, tone?: ToastState['tone']) => void;
  clear: () => void;
}

export const useToast = create<ToastState>(set => ({
  message: null,
  tone: 'info',
  key: 0,
  show: (message, tone = 'info') => set(s => ({ message, tone, key: s.key + 1 })),
  clear: () => set({ message: null }),
}));

export const toast = (message: string, tone?: ToastState['tone']) => useToast.getState().show(message, tone);

export function ToastHost() {
  const { message, tone, key, clear } = useToast();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(clear, 3200);
    return () => clearTimeout(t);
  }, [message, key, clear]);
  if (!message) return null;
  const bg = tone === 'error' ? 'bg-[#B3261E]' : tone === 'success' ? 'bg-sea' : 'bg-ink';
  return (
    <Animated.View
      key={key}
      entering={FadeInUp}
      exiting={FadeOutDown}
      pointerEvents="none"
      className={`absolute left-4 right-4 rounded-2xl px-4 py-3 ${bg}`}
      style={{ bottom: insets.bottom + 72, zIndex: 100, elevation: 10 }}
    >
      <Text className="text-center text-[14px] font-semibold text-white">{message}</Text>
    </Animated.View>
  );
}
