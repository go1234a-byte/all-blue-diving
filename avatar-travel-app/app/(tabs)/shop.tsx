import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { PaymentSheet } from '@/components/payment/PaymentSheet';
import { Card, ModeBadge, Screen } from '@/components/ui/Screen';
import { toast } from '@/components/ui/Toast';
import { formatWon, PRODUCT_LIST, type Product } from '@/constants/products';
import { koDateTime } from '@/lib/date';
import { portoneConfigured } from '@/services/payment';
import { useTravelStore } from '@/store/useTravelStore';

export default function ShopScreen() {
  const hasCamera = useTravelStore(s => s.hasCamera);
  const filmLeft = useTravelStore(s => s.filmLeft);
  const purchases = useTravelStore(s => s.purchases);
  const grantPurchase = useTravelStore(s => s.grantPurchase);
  const [buying, setBuying] = useState<Product | null>(null);

  return (
    <Screen
      title="상점"
      subtitle="아바타 여행에 필요한 물건을 사요"
      right={<ModeBadge live={portoneConfigured()} liveText="포트원 실결제" mockText="테스트 결제" />}
    >
      {/* 내 가방 */}
      <Card className="flex-row items-center gap-4">
        <View className="h-14 w-14 items-center justify-center rounded-2xl bg-paper">
          <Text className="text-2xl">🎒</Text>
        </View>
        <View className="flex-1">
          <Text className="text-xs font-bold text-muted">내 가방</Text>
          <Text className="text-[15px] font-bold text-ink">
            {hasCamera ? '📷 빈티지 35mm 카메라' : '카메라 없음'} · 🎞️ 필름 {filmLeft}컷
          </Text>
          <Text className="text-[12px] text-muted">
            {!hasCamera ? '카메라를 사야 사진을 찍을 수 있어요' : filmLeft === 0 ? '필름을 넣어야 찍을 수 있어요' : '지도와 식당에서 필름 찍기를 눌러 보세요'}
          </Text>
        </View>
      </Card>

      {PRODUCT_LIST.map(p => {
        const owned = p.id === 'vintage-35mm-camera' && hasCamera;
        return (
          <Card key={p.id} className="gap-3">
            <View className="h-40 items-center justify-center rounded-2xl bg-[#F6EFE4]">
              {p.id === 'vintage-35mm-camera' ? <CameraArt /> : <FilmArt />}
            </View>
            <View>
              <Text className="text-lg font-extrabold text-ink">{p.name}</Text>
              <Text className="mt-0.5 text-[13px] leading-5 text-muted">{p.description}</Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-xl font-extrabold text-ink">{formatWon(p.price)}</Text>
              <Pressable
                disabled={owned}
                onPress={() => setBuying(p)}
                className={`rounded-2xl px-5 py-3 ${owned ? 'bg-[#D7DCE3]' : 'bg-brand'}`}
              >
                <Text className={`font-bold ${owned ? 'text-muted' : 'text-white'}`}>{owned ? '보유 중' : '구매하기'}</Text>
              </Pressable>
            </View>
            {p.id === 'color-film-24' && !hasCamera && <Text className="text-[12px] text-[#8A5A00]">필름만 있어도 카메라가 없으면 찍을 수 없어요.</Text>}
          </Card>
        );
      })}

      {purchases.length > 0 && (
        <Card className="gap-2">
          <Text className="text-sm font-bold text-muted">구매 내역</Text>
          {purchases.map(p => (
            <View key={p.paymentId} className="flex-row items-center justify-between border-t border-line pt-2">
              <View className="flex-1">
                <Text className="font-semibold text-ink">{p.productName}</Text>
                <Text className="text-[11px] text-muted">{koDateTime(p.paidAt)} · {p.method} · {p.paymentId}</Text>
              </View>
              <View className="items-end">
                <Text className="font-bold text-ink">{formatWon(p.amount)}</Text>
                <Text className={`text-[10px] font-bold ${p.mode === 'live' ? 'text-sea' : 'text-[#8A5A00]'}`}>{p.mode === 'live' ? '실결제' : '테스트'}</Text>
              </View>
            </View>
          ))}
        </Card>
      )}

      <PaymentSheet
        product={buying}
        onClose={() => setBuying(null)}
        onPaid={purchase => {
          const ok = grantPurchase(purchase);
          if (ok) toast(`${purchase.productName} 구매 완료!`, 'success');
          return ok;
        }}
      />
    </Screen>
  );
}

function CameraArt() {
  return (
    <Svg width={170} height={120} viewBox="0 0 170 120">
      <Rect x={10} y={30} width={150} height={80} rx={12} fill="#2B2F3A" />
      <Rect x={10} y={30} width={150} height={26} rx={10} fill="#C9CED6" />
      <Rect x={22} y={18} width={34} height={16} rx={4} fill="#C9CED6" />
      <Rect x={118} y={20} width={24} height={14} rx={3} fill="#3A3F4B" />
      <Circle cx={85} cy={74} r={30} fill="#1B1E25" stroke="#E8EBF0" strokeWidth={5} />
      <Circle cx={85} cy={74} r={17} fill="#2E4A6B" />
      <Circle cx={92} cy={67} r={5} fill="#9FC6FF" />
      <Circle cx={140} cy={46} r={5} fill="#E4572E" />
      <Path d="M18 66 h22 M18 78 h22 M18 90 h22" stroke="#4A4F5C" strokeWidth={3} />
    </Svg>
  );
}

function FilmArt() {
  return (
    <Svg width={170} height={120} viewBox="0 0 170 120">
      <Rect x={30} y={20} width={70} height={84} rx={10} fill="#F2B134" />
      <Rect x={30} y={36} width={70} height={52} fill="#E4572E" />
      <Rect x={50} y={8} width={30} height={14} rx={3} fill="#3A3F4B" />
      <Path d="M100 40 h50 v40 h-50z" fill="#4A3B2A" />
      {[0, 1, 2, 3, 4].map(i => <Rect key={i} x={104 + i * 10} y={44} width={5} height={5} fill="#F6EFE4" />)}
      {[0, 1, 2, 3, 4].map(i => <Rect key={`b${i}`} x={104 + i * 10} y={71} width={5} height={5} fill="#F6EFE4" />)}
      <Path d="M40 62 h50" stroke="#FFFFFF" strokeWidth={4} />
      <Path d="M48 72 h34" stroke="#FFFFFF" strokeWidth={3} opacity={0.7} />
    </Svg>
  );
}
