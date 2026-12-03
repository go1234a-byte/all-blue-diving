/**
 * 포트원 V2 결제 요청 만들기 + 서버 검증.
 * EXPO_PUBLIC_PORTONE_STORE_ID 와 채널 키가 없으면 테스트(Mock) 결제로 동작합니다.
 */
import { randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';

import type { Product } from '@/constants/products';

import { postJSON } from './api';

const STORE_ID = process.env.EXPO_PUBLIC_PORTONE_STORE_ID ?? '';
const CHANNEL_CARD = process.env.EXPO_PUBLIC_PORTONE_CHANNEL_KEY_CARD ?? '';
const CHANNEL_KAKAO = process.env.EXPO_PUBLIC_PORTONE_CHANNEL_KEY_KAKAOPAY ?? '';

export interface PayMethodOption {
  id: 'card' | 'kakaopay' | 'tosspay-mock' | 'card-mock' | 'kakaopay-mock';
  label: string;
  sub: string;
  live: boolean;
  payMethod: 'CARD' | 'EASY_PAY';
  channelKey?: string;
  easyPayProvider?: 'KAKAOPAY';
}

export const portoneConfigured = () => STORE_ID.length > 0 && (CHANNEL_CARD.length > 0 || CHANNEL_KAKAO.length > 0);

export function payMethods(): PayMethodOption[] {
  if (portoneConfigured()) {
    const list: PayMethodOption[] = [];
    if (CHANNEL_CARD) list.push({ id: 'card', label: '신용·체크카드', sub: '토스페이먼츠', live: true, payMethod: 'CARD', channelKey: CHANNEL_CARD });
    if (CHANNEL_KAKAO) list.push({ id: 'kakaopay', label: '카카오페이', sub: '간편결제', live: true, payMethod: 'EASY_PAY', channelKey: CHANNEL_KAKAO, easyPayProvider: 'KAKAOPAY' });
    return list;
  }
  return [
    { id: 'card-mock', label: '신용·체크카드', sub: '테스트 결제', live: false, payMethod: 'CARD' },
    { id: 'kakaopay-mock', label: '카카오페이', sub: '테스트 결제', live: false, payMethod: 'EASY_PAY' },
    { id: 'tosspay-mock', label: '토스페이', sub: '테스트 결제', live: false, payMethod: 'EASY_PAY' },
  ];
}

export const newPaymentId = (live: boolean) => `${live ? 'pay' : 'mock'}_${randomUUID().replace(/-/g, '').slice(0, 24)}`;

/** @portone/react-native-sdk <Payment request> / browser-sdk requestPayment 에 그대로 넣는 값 */
export function buildPaymentRequest(product: Product, method: PayMethodOption, paymentId: string) {
  return {
    storeId: STORE_ID,
    channelKey: method.channelKey,
    paymentId,
    orderName: product.name,
    totalAmount: product.price,
    currency: 'KRW' as const,
    payMethod: method.payMethod,
    ...(method.easyPayProvider ? { easyPay: { easyPayProvider: method.easyPayProvider } } : {}),
    customData: { productId: product.id },
    // 카드사·카카오페이 앱에서 결제 후 이 앱으로 돌아오기 위한 스킴
    appScheme: 'daniyeoolge://',
    ...(Platform.OS === 'web' && typeof window !== 'undefined' ? { redirectUrl: `${window.location.origin}/shop` } : {}),
  };
}

export interface VerifyResult {
  ok: boolean;
  mode: 'live' | 'mock';
  reason?: string;
  amount?: number;
  method?: string;
  paidAt?: string;
}

/** 결제 후 서버에서 포트원 결제를 다시 조회해 금액·상태를 확인합니다. */
export async function verifyOnServer(paymentId: string, productId: string, product: Product): Promise<VerifyResult> {
  try {
    const { data } = await postJSON<VerifyResult>('/api/payments/verify', { paymentId, productId });
    return data;
  } catch {
    // 서버에 닿지 못함: 테스트 결제만 앱에서 승인, 실결제는 절대 앱 단독으로 승인하지 않음
    if (paymentId.startsWith('mock_') && !portoneConfigured()) {
      return { ok: true, mode: 'mock', amount: product.price, method: '테스트 결제 (오프라인)', paidAt: new Date().toISOString() };
    }
    return { ok: false, mode: 'live', reason: '결제 확인 서버에 연결하지 못했어요. 결제는 포트원 콘솔에서 확인 후 다시 시도해 주세요.' };
  }
}
