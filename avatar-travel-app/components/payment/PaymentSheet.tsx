import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { formatWon, type Product } from '@/constants/products';
import type { Purchase } from '@/lib/types';
import {
  buildPaymentRequest,
  newPaymentId,
  payMethods,
  portoneConfigured,
  verifyOnServer,
  type PayMethodOption,
} from '@/services/payment';

import { LivePayment } from './LivePayment';

type Step =
  | { kind: 'choose' }
  | { kind: 'paying'; method: PayMethodOption; paymentId: string }
  | { kind: 'verifying' }
  | { kind: 'done'; purchase: Purchase }
  | { kind: 'error'; reason: string };

/**
 * 결제 흐름: 결제 수단 선택 → 포트원 결제창(또는 테스트 결제창) → 서버 검증 → 지급
 */
export function PaymentSheet({
  product,
  onClose,
  onPaid,
}: {
  product: Product | null;
  onClose: () => void;
  onPaid: (purchase: Purchase) => boolean;
}) {
  const [step, setStep] = useState<Step>({ kind: 'choose' });
  const methods = useMemo(() => payMethods(), []);
  const live = portoneConfigured();

  const close = () => {
    setStep({ kind: 'choose' });
    onClose();
  };

  const finish = useCallback(
    async (method: PayMethodOption, r: { ok: true; paymentId: string } | { ok: false; reason: string }) => {
      if (!product) return;
      if (!r.ok) {
        setStep({ kind: 'error', reason: r.reason });
        return;
      }
      setStep({ kind: 'verifying' });
      const v = await verifyOnServer(r.paymentId, product.id, product);
      if (!v.ok) {
        setStep({ kind: 'error', reason: v.reason ?? '결제를 확인하지 못했어요.' });
        return;
      }
      const purchase: Purchase = {
        paymentId: r.paymentId,
        productId: product.id,
        productName: product.name,
        amount: v.amount ?? product.price,
        method: v.method ?? method.label,
        mode: v.mode,
        paidAt: v.paidAt ?? new Date().toISOString(),
      };
      const granted = onPaid(purchase);
      if (!granted) setStep({ kind: 'error', reason: '이미 지급된 결제예요.' });
      else setStep({ kind: 'done', purchase });
    },
    [product, onPaid],
  );

  if (!product) return null;

  return (
    <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <SafeAreaView className="flex-1 bg-paper">
        <View className="flex-row items-center justify-between border-b border-line px-5 py-4">
          <Text className="text-lg font-extrabold text-ink">결제</Text>
          <Pressable onPress={close} hitSlop={12}>
            <Text className="text-base font-semibold text-muted">닫기</Text>
          </Pressable>
        </View>

        {step.kind === 'paying' && step.method.live ? (
          <LivePayment
            request={buildPaymentRequest(product, step.method, step.paymentId)}
            onDone={r => finish(step.method, r)}
          />
        ) : (
          <View className="flex-1 gap-4 p-5">
            <View className="rounded-3xl border border-line bg-white p-5">
              <Text className="text-sm text-muted">주문 상품</Text>
              <Text className="mt-1 text-lg font-bold text-ink">{product.name}</Text>
              <Text className="mt-3 text-[28px] font-extrabold text-ink">{formatWon(product.price)}</Text>
              <View className={`mt-3 self-start rounded-full px-2.5 py-1 ${live ? 'bg-sea/15' : 'bg-sun/25'}`}>
                <Text className={`text-[11px] font-bold ${live ? 'text-sea' : 'text-[#8A5A00]'}`}>
                  {live ? '포트원 실결제 · 결제 후 서버에서 금액을 다시 확인해요' : '테스트 결제 모드 · 실제 돈이 나가지 않아요'}
                </Text>
              </View>
            </View>

            {step.kind === 'choose' && (
              <View className="gap-2.5">
                <Text className="text-sm font-bold text-muted">결제 수단</Text>
                {methods.map(m => (
                  <Pressable
                    key={m.id}
                    onPress={() => setStep({ kind: 'paying', method: m, paymentId: newPaymentId(m.live) })}
                    className="flex-row items-center justify-between rounded-2xl border border-line bg-white px-4 py-4 active:bg-[#F0F3F6]"
                  >
                    <View>
                      <Text className="text-base font-bold text-ink">{m.label}</Text>
                      <Text className="text-xs text-muted">{m.sub}</Text>
                    </View>
                    <Text className="text-base font-bold text-brand">{formatWon(product.price)} 결제</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {step.kind === 'paying' && !step.method.live && (
              <MockPgWindow method={step.method} amount={product.price} onResult={r => finish(step.method, r.ok ? { ok: true, paymentId: step.paymentId } : r)} />
            )}

            {step.kind === 'verifying' && (
              <View className="items-center gap-3 py-8">
                <ActivityIndicator size="large" />
                <Text className="font-semibold text-ink">서버에서 결제를 확인하고 있어요…</Text>
              </View>
            )}

            {step.kind === 'done' && (
              <View className="items-center gap-3 rounded-3xl bg-white p-6">
                <Text className="text-4xl">🎉</Text>
                <Text className="text-lg font-bold text-ink">구매 완료!</Text>
                <Text className="text-center text-sm text-muted">
                  {step.purchase.productName}을(를) 받았어요.{'\n'}결제 번호 {step.purchase.paymentId}
                </Text>
                <Pressable onPress={close} className="mt-2 w-full items-center rounded-2xl bg-ink py-3.5">
                  <Text className="font-bold text-white">확인</Text>
                </Pressable>
              </View>
            )}

            {step.kind === 'error' && (
              <View className="items-center gap-3 rounded-3xl bg-white p-6">
                <Text className="text-4xl">⚠️</Text>
                <Text className="text-lg font-bold text-ink">결제가 완료되지 않았어요</Text>
                <Text className="text-center text-sm text-muted">{step.reason}</Text>
                <Pressable onPress={() => setStep({ kind: 'choose' })} className="mt-2 w-full items-center rounded-2xl bg-ink py-3.5">
                  <Text className="font-bold text-white">다시 시도</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

/** 포트원 설정이 없을 때 쓰는 가짜 PG 결제창 */
function MockPgWindow({
  method,
  amount,
  onResult,
}: {
  method: PayMethodOption;
  amount: number;
  onResult: (r: { ok: true } | { ok: false; reason: string }) => void;
}) {
  const [busy, setBusy] = useState(false);
  const easy = method.payMethod === 'EASY_PAY';
  return (
    <View className="overflow-hidden rounded-3xl border border-line bg-white">
      <View className={`px-5 py-3 ${method.id === 'kakaopay-mock' ? 'bg-[#FEE500]' : method.id === 'tosspay-mock' ? 'bg-[#0064FF]' : 'bg-ink'}`}>
        <Text className={`font-extrabold ${method.id === 'kakaopay-mock' ? 'text-[#191919]' : 'text-white'}`}>{method.label} · 테스트 결제창</Text>
      </View>
      <View className="gap-3 p-5">
        {easy ? (
          <Text className="text-sm text-ink">휴대폰 앱에서 결제를 승인하는 단계를 흉내 냅니다.</Text>
        ) : (
          <View className="gap-1">
            <Text className="text-xs text-muted">카드 번호 (테스트)</Text>
            <Text className="font-mono text-base tracking-widest text-ink">4242 •••• •••• 4242</Text>
          </View>
        )}
        <View className="flex-row justify-between">
          <Text className="text-muted">결제 금액</Text>
          <Text className="font-bold text-ink">{formatWon(amount)}</Text>
        </View>
        <View className="mt-2 flex-row gap-3">
          <Pressable disabled={busy} onPress={() => onResult({ ok: false, reason: '결제를 취소했어요.' })} className="flex-1 items-center rounded-2xl bg-[#EEF1F4] py-3.5">
            <Text className="font-bold text-ink">취소</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => {
              setBusy(true);
              setTimeout(() => onResult({ ok: true }), 1200);
            }}
            className="flex-1 items-center rounded-2xl bg-brand py-3.5"
          >
            {busy ? <ActivityIndicator color="#fff" /> : <Text className="font-bold text-white">결제 승인</Text>}
          </Pressable>
        </View>
      </View>
    </View>
  );
}
