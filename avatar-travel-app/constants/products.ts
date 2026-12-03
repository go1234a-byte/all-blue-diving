/**
 * 상점 상품. 가격은 여기 한 곳에서만 정합니다.
 * 서버 결제 검증(app/api/payments/verify+api.ts)도 이 값과 포트원 실제 결제 금액을 비교합니다.
 */
export type ProductId = 'vintage-35mm-camera' | 'color-film-24';

export interface Product {
  id: ProductId;
  name: string;
  price: number; // KRW
  description: string;
  /** 필름 리필이면 추가되는 컷 수 */
  cuts?: number;
}

export const PRODUCTS: Record<ProductId, Product> = {
  'vintage-35mm-camera': {
    id: 'vintage-35mm-camera',
    name: '빈티지 35mm 필름 카메라',
    price: 3900,
    description: '아바타 목에 거는 은색 필름 카메라. 여행 지도와 식당에서 사진을 찍을 수 있어요.',
  },
  'color-film-24': {
    id: 'color-film-24',
    name: '컬러 필름 24컷 리필',
    price: 1500,
    description: '따뜻한 색감의 컬러 필름 한 롤. 한 장 찍을 때마다 한 컷씩 줄어요.',
    cuts: 24,
  },
};

export const PRODUCT_LIST = Object.values(PRODUCTS);

export function getProduct(id: string): Product | undefined {
  return PRODUCTS[id as ProductId];
}

export const formatWon = (n: number) => `${n.toLocaleString('ko-KR')}원`;
