import { mockDiary, mockMenus, mockOrder } from '@/lib/mockAi';
import type { AiSource, DiaryResult, MenuItem, OrderLine, Place } from '@/lib/types';

import { postJSON } from './api';

/**
 * Claude 는 서버(app/api/*)에서만 호출합니다.
 * 서버에 키가 없으면 서버가 mock 을, 서버에 닿지 못하면 앱이 직접 mock 을 만듭니다.
 */
const slim = (p: Place) => ({
  id: p.id, name: p.name, address: p.address, city: p.city, lat: p.lat, lng: p.lng,
  rating: p.rating, ratingCount: p.ratingCount, category: p.category, cuisine: p.cuisine,
  reviews: p.reviews.slice(0, 5), source: p.source,
});

export async function fetchMenus(place: Place): Promise<{ menus: MenuItem[]; source: AiSource }> {
  try {
    const { status, data } = await postJSON<{ menus: MenuItem[]; source: AiSource }>('/api/menu', { place: slim(place) });
    if (status === 200 && data.menus?.length) return data;
  } catch { /* 서버 없음 → 아래 mock */ }
  return { menus: mockMenus(place), source: 'mock-offline' };
}

export async function fetchOrder(place: Place, menu: MenuItem, avatarName: string): Promise<{ lines: OrderLine[]; source: AiSource }> {
  try {
    const { status, data } = await postJSON<{ lines: OrderLine[]; source: AiSource }>('/api/order', { place: slim(place), menu, avatarName });
    if (status === 200 && data.lines?.length) return data;
  } catch { /* mock */ }
  return { lines: mockOrder(place, menu, avatarName), source: 'mock-offline' };
}

export async function fetchDiary(place: Place, menu: MenuItem): Promise<{ diary: DiaryResult; source: AiSource }> {
  try {
    const { status, data } = await postJSON<{ diary: DiaryResult; source: AiSource }>('/api/diary', { place: slim(place), menu });
    if (status === 200 && data.diary) return data;
  } catch { /* mock */ }
  return { diary: mockDiary(place, menu), source: 'mock-offline' };
}

export const SOURCE_LABEL: Record<AiSource, string> = {
  claude: 'Claude가 만든 결과',
  mock: '시뮬레이션 (서버에 Claude 키 없음)',
  'mock-offline': '시뮬레이션 (서버 연결 안 됨)',
};
