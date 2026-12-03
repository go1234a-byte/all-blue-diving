import * as PortOne from '@portone/browser-sdk/v2';
import { useEffect } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';

/** 웹: 포트원 V2 브라우저 SDK 결제창 */
export function LivePayment({
  request,
  onDone,
}: {
  request: Record<string, unknown>;
  onDone: (r: { ok: true; paymentId: string } | { ok: false; reason: string }) => void;
}) {
  useEffect(() => {
    let alive = true;
    PortOne.requestPayment(request as unknown as PortOne.PaymentRequest)
      .then(res => {
        if (!alive) return;
        if (!res) onDone({ ok: false, reason: '결제창을 열지 못했어요.' });
        else if (res.code) onDone({ ok: false, reason: res.message ?? `결제 실패 (${res.code})` });
        else onDone({ ok: true, paymentId: res.paymentId });
      })
      .catch((e: Error) => alive && onDone({ ok: false, reason: e.message }));
    return () => {
      alive = false;
    };
  }, [request, onDone]);
  return (
    <View className="flex-1 items-center justify-center gap-3">
      <ActivityIndicator />
      <Text className="text-muted">포트원 결제창이 열렸어요</Text>
    </View>
  );
}
