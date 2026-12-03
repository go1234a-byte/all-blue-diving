/**
 * 포트원 V2 결제 검증 (서버 전용).
 *
 * 실결제 모드 (PORTONE_API_SECRET 있음)
 *   GET https://api.portone.io/payments/{paymentId}  (Authorization: PortOne {secret})
 *   → status === 'PAID', 통화 KRW, 금액 === 상품 가격, customData.productId 일치일 때만 지급
 * 테스트 모드 (secret 없음)
 *   → 'mock_' 으로 시작하는 결제만 승인. 실결제 모드에서는 mock 결제를 거부
 */
import { getProduct } from '@/constants/products';

export interface VerifyResult {
  ok: boolean;
  mode: 'live' | 'mock';
  reason?: string;
  amount?: number;
  method?: string;
  paidAt?: string;
}

type PortOnePayment = {
  id: string;
  status: string;
  storeId?: string;
  amount?: { total: number };
  currency?: string;
  customData?: string;
  paidAt?: string;
  method?: { type?: string; provider?: string };
};

export const portoneLive = () => !!process.env.PORTONE_API_SECRET;

export async function verifyPayment(paymentId: string, productId: string): Promise<VerifyResult> {
  const product = getProduct(productId);
  if (!product) return { ok: false, mode: portoneLive() ? 'live' : 'mock', reason: '없는 상품이에요.' };
  if (!paymentId || paymentId.length > 120) return { ok: false, mode: 'mock', reason: '결제 번호가 올바르지 않아요.' };

  const secret = process.env.PORTONE_API_SECRET;
  if (!secret) {
    if (!paymentId.startsWith('mock_')) {
      return { ok: false, mode: 'mock', reason: '서버에 PORTONE_API_SECRET 이 없어 실결제를 확인할 수 없어요.' };
    }
    return { ok: true, mode: 'mock', amount: product.price, method: '테스트 결제', paidAt: new Date().toISOString() };
  }

  if (paymentId.startsWith('mock_')) return { ok: false, mode: 'live', reason: '실결제 모드에서는 테스트 결제를 받을 수 없어요.' };

  let payment: PortOnePayment;
  try {
    const res = await fetch(`https://api.portone.io/payments/${encodeURIComponent(paymentId)}`, {
      headers: { Authorization: `PortOne ${secret}` },
    });
    if (!res.ok) return { ok: false, mode: 'live', reason: `포트원 결제 조회 실패 (${res.status})` };
    payment = (await res.json()) as PortOnePayment;
  } catch {
    return { ok: false, mode: 'live', reason: '포트원 서버에 연결하지 못했어요.' };
  }

  const storeId = process.env.EXPO_PUBLIC_PORTONE_STORE_ID;
  if (storeId && payment.storeId && payment.storeId !== storeId) return { ok: false, mode: 'live', reason: '다른 상점의 결제예요.' };
  if (payment.status !== 'PAID') return { ok: false, mode: 'live', reason: `결제가 완료되지 않았어요 (${payment.status}).` };
  if (payment.currency && payment.currency !== 'KRW') return { ok: false, mode: 'live', reason: '통화가 달라요.' };
  if (payment.amount?.total !== product.price) return { ok: false, mode: 'live', reason: '결제 금액이 상품 가격과 달라요.' };

  try {
    const data = payment.customData ? (JSON.parse(payment.customData) as { productId?: string }) : {};
    if (data.productId !== productId) return { ok: false, mode: 'live', reason: '결제한 상품이 달라요.' };
  } catch {
    return { ok: false, mode: 'live', reason: '결제 정보(customData)를 읽지 못했어요.' };
  }

  return {
    ok: true,
    mode: 'live',
    amount: payment.amount.total,
    method: payment.method?.provider ?? payment.method?.type ?? '카드',
    paidAt: payment.paidAt ?? new Date().toISOString(),
  };
}
