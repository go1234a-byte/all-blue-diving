import { verifyPayment } from '@/server/portone';
import { bad } from '@/server/validate';

/**
 * POST /api/payments/verify  { paymentId, productId } → VerifyResult
 *
 * 운영 환경에서는 이미 지급한 paymentId 를 DB에 기록해 같은 결제로 두 번 지급하지 않도록 하세요.
 * (이 예제는 서버 DB가 없어 앱의 구매 기록으로 중복을 막습니다.)
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { paymentId?: unknown; productId?: unknown } | null;
  if (typeof body?.paymentId !== 'string' || typeof body?.productId !== 'string') return bad('paymentId 와 productId 가 필요해요.');
  const result = await verifyPayment(body.paymentId, body.productId);
  return Response.json(result, { status: result.ok ? 200 : 402 });
}
