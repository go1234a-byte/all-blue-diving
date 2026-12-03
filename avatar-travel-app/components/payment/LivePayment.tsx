import { Payment } from '@portone/react-native-sdk';
import type { PaymentRequest } from '@portone/browser-sdk/v2';

/** 포트원 V2 React Native SDK 결제창 (웹뷰). 실제 PG(토스페이먼츠·카카오페이 등)로 연결됩니다. */
export function LivePayment({
  request,
  onDone,
}: {
  request: Record<string, unknown>;
  onDone: (r: { ok: true; paymentId: string } | { ok: false; reason: string }) => void;
}) {
  return (
    <Payment
      request={request as unknown as Omit<PaymentRequest, 'requestUrl'>}
      style={{ flex: 1 }}
      onComplete={res => {
        if (res.code) onDone({ ok: false, reason: res.message ?? `결제 실패 (${res.code})` });
        else onDone({ ok: true, paymentId: res.paymentId });
      }}
      onError={err => onDone({ ok: false, reason: err.message || '결제창 오류' })}
    />
  );
}
