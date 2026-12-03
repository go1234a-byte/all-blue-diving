import { Text, View } from 'react-native';
import Animated, { FadeOut, ZoomIn } from 'react-native-reanimated';

/** 아바타 머리 위 말풍선. text 가 바뀔 때마다 톡 튀어나옵니다. */
export function SpeechBubble({ text, tone = 'avatar' }: { text: string; tone?: 'avatar' | 'staff' }) {
  return (
    <Animated.View
      key={text}
      entering={ZoomIn.springify().damping(14)}
      exiting={FadeOut.duration(120)}
      className="items-center"
      style={{ maxWidth: 240 }}
    >
      <View className={`rounded-2xl px-3.5 py-2 ${tone === 'staff' ? 'bg-ink' : 'bg-white'}`} style={{ shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 4 }}>
        <Text className={`text-[14px] font-bold leading-5 ${tone === 'staff' ? 'text-white' : 'text-ink'}`}>{text}</Text>
      </View>
      <View
        style={{
          width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 8,
          borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: tone === 'staff' ? '#1B2236' : '#FFFFFF',
        }}
      />
    </Animated.View>
  );
}
