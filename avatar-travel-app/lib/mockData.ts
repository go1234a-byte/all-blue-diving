import type { Place } from './types';

/**
 * Google Places 키가 없을 때 쓰는 식당 데이터.
 * 이름과 좌표는 실제 가게 기준이고, 평점·리뷰는 화면 확인용 예시입니다.
 */
export const MOCK_PLACES: Place[] = [
  {
    id: 'mock-fuunji', name: '후운지 신주쿠 (츠케멘)', address: '도쿄도 시부야구 요요기 2-14-3', city: '도쿄',
    lat: 35.6862, lng: 139.6966, rating: 4.4, ratingCount: 8120, category: '라멘·츠케멘', cuisine: 'ramen',
    mockScene: 'restaurant', tint: '#8C2F2F', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 A', rating: 5, text: '진한 어패류 돈코츠 국물에 굵은 면을 찍어 먹는 츠케멘. 줄이 길지만 회전이 빨라요.', when: '1주 전' },
      { author: '여행자 B', rating: 4, text: '마지막에 국물을 희석하는 스프와리까지 꼭 해 보세요. 반숙 달걀 추가 추천.', when: '1달 전' },
      { author: '여행자 C', rating: 4, text: '양이 많아요. 곱빼기는 무료지만 보통도 충분했어요.', when: '2달 전' },
    ],
  },
  {
    id: 'mock-sushisei', name: '스시세이 츠키지 본점', address: '도쿄도 주오구 츠키지 4-13-9', city: '도쿄',
    lat: 35.6654, lng: 139.7703, rating: 4.3, ratingCount: 2310, category: '스시', cuisine: 'sushi',
    mockScene: 'restaurant', tint: '#2F4F6B', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 D', rating: 5, text: '아침 일찍 가면 카운터에서 바로 쥐어 주는 오마카세 세트가 최고예요.', when: '3주 전' },
      { author: '여행자 E', rating: 4, text: '참치 뱃살(오토로)이 입에서 녹아요. 가격은 시장 근처치고 합리적.', when: '1달 전' },
    ],
  },
  {
    id: 'mock-motomura', name: '규카츠 모토무라 시부야점', address: '도쿄도 시부야구 시부야 3-18-10', city: '도쿄',
    lat: 35.6595, lng: 139.6997, rating: 4.5, ratingCount: 6400, category: '규카츠', cuisine: 'gyukatsu',
    mockScene: 'restaurant', tint: '#5B4033', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 F', rating: 5, text: '겉은 바삭, 속은 레어. 작은 화로에 직접 구워 먹는 재미가 있어요.', when: '2주 전' },
      { author: '여행자 G', rating: 4, text: '지하라 줄이 계단까지 이어져요. 마밥(토로로)과 같이 먹으면 꿀맛.', when: '1달 전' },
    ],
  },
  {
    id: 'mock-bluebottle', name: '블루보틀 커피 기요스미시라카와', address: '도쿄도 고토구 히라노 1-4-8', city: '도쿄',
    lat: 35.6806, lng: 139.8023, rating: 4.3, ratingCount: 3900, category: '카페', cuisine: 'cafe',
    mockScene: 'cafe', tint: '#3C6E8F', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 H', rating: 5, text: '창고를 개조한 넓은 공간. 핸드드립 싱글 오리진이 산뜻해요.', when: '1주 전' },
      { author: '여행자 I', rating: 4, text: '뉴올리언스 아이스 커피가 달달하고 시원해요.', when: '3주 전' },
    ],
  },
  {
    id: 'mock-ichiran-dotonbori', name: '이치란 라멘 도톤보리점', address: '오사카부 오사카시 주오구 도톤보리 1-4-16', city: '오사카',
    lat: 34.6687, lng: 135.5031, rating: 4.2, ratingCount: 15400, category: '돈코츠 라멘', cuisine: 'ramen',
    mockScene: 'restaurant', tint: '#7A2E2A', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 J', rating: 5, text: '1인 칸막이 자리에서 주문서에 맵기·면 굵기를 고르는 방식이 신기해요.', when: '5일 전' },
      { author: '여행자 K', rating: 4, text: '비밀 소스 2배로 하면 칼칼해요. 가에다마(면 추가) 필수.', when: '1달 전' },
    ],
  },
  {
    id: 'mock-daruma', name: '쿠시카츠 다루마 신세카이 총본점', address: '오사카부 오사카시 나니와구 에비스히가시 2-3-9', city: '오사카',
    lat: 34.6515, lng: 135.5059, rating: 4.1, ratingCount: 7200, category: '쿠시카츠', cuisine: 'kushikatsu',
    mockScene: 'restaurant', tint: '#9C6B1F', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 L', rating: 4, text: '소스는 한 번만 찍기! 바삭한 소고기 꼬치와 연근이 맛있어요.', when: '2주 전' },
      { author: '여행자 M', rating: 4, text: '시끌벅적한 신세카이 분위기와 잘 어울리는 맛. 하이볼과 찰떡.', when: '2달 전' },
    ],
  },
  {
    id: 'mock-551', name: '551 호라이 난바 본점', address: '오사카부 오사카시 주오구 난바 3-6-3', city: '오사카',
    lat: 34.6658, lng: 135.5016, rating: 4.3, ratingCount: 9800, category: '부타망·만두', cuisine: 'butaman',
    mockScene: 'street', tint: '#C0392B', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 N', rating: 5, text: '갓 쪄낸 부타망이 폭신하고 육즙 가득. 겨자 찍어 먹어요.', when: '1주 전' },
      { author: '여행자 O', rating: 4, text: '포장 줄이 길지만 금방 빠져요. 슈마이도 맛있어요.', when: '1달 전' },
    ],
  },
  {
    id: 'mock-hokkyokusei', name: '홋쿄쿠세이 신사이바시 본점', address: '오사카부 오사카시 주오구 니시신사이바시 2-7-27', city: '오사카',
    lat: 34.6716, lng: 135.4990, rating: 4.2, ratingCount: 3100, category: '오므라이스', cuisine: 'omurice',
    mockScene: 'restaurant', tint: '#6B5B3E', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 P', rating: 5, text: '오므라이스 원조집. 다다미방에 앉아 먹는 치킨 오므라이스가 포근해요.', when: '3주 전' },
    ],
  },
  {
    id: 'mock-bakga', name: '광장시장 박가네 빈대떡', address: '서울 종로구 종로32길 2', city: '서울',
    lat: 37.5700, lng: 126.9996, rating: 4.3, ratingCount: 5200, category: '빈대떡·전', cuisine: 'bindaetteok',
    mockScene: 'street', tint: '#B5651D', currency: 'KRW', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 Q', rating: 5, text: '맷돌로 간 녹두로 바로 부쳐 주는 빈대떡. 막걸리랑 같이 먹으면 최고.', when: '1주 전' },
      { author: '여행자 R', rating: 4, text: '육회 탕탕이와 마약김밥도 근처라 같이 먹기 좋아요.', when: '1달 전' },
    ],
  },
  {
    id: 'mock-woorae', name: '우래옥', address: '서울 중구 창경궁로 62-29', city: '서울',
    lat: 37.5684, lng: 126.9984, rating: 4.4, ratingCount: 4100, category: '평양냉면', cuisine: 'naengmyeon',
    mockScene: 'restaurant', tint: '#4F6D5A', currency: 'KRW', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 S', rating: 5, text: '슴슴하면서 깊은 육수. 메밀향이 진해요. 불고기와 같이 시키세요.', when: '2주 전' },
    ],
  },
  {
    id: 'mock-londonbagel', name: '런던 베이글 뮤지엄 안국점', address: '서울 종로구 북촌로4길 20', city: '서울',
    lat: 37.5791, lng: 126.9867, rating: 4.2, ratingCount: 6800, category: '베이글·카페', cuisine: 'bakery',
    mockScene: 'cafe', tint: '#8A6A4A', currency: 'KRW', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 T', rating: 4, text: '오픈런 필수. 쪽파 크림치즈 베이글이 쫀득하고 고소해요.', when: '1주 전' },
    ],
  },
  {
    id: 'mock-ichiran-honten', name: '이치란 본점 (나카스)', address: '후쿠오카현 후쿠오카시 하카타구 나카스 5-3-2', city: '후쿠오카',
    lat: 33.5933, lng: 130.4060, rating: 4.2, ratingCount: 11800, category: '돈코츠 라멘', cuisine: 'ramen',
    mockScene: 'restaurant', tint: '#7A2E2A', currency: 'JPY', photos: [], source: 'mock',
    reviews: [
      { author: '여행자 U', rating: 5, text: '하카타 돈코츠 본고장의 본점. 24시간이라 밤늦게 가기 좋아요.', when: '2주 전' },
    ],
  },
];

export const MOCK_CITIES: { name: string; lat: number; lng: number }[] = [
  { name: '도쿄', lat: 35.6812, lng: 139.7671 },
  { name: '오사카', lat: 34.6687, lng: 135.5013 },
  { name: '서울', lat: 37.5665, lng: 126.978 },
  { name: '후쿠오카', lat: 33.5902, lng: 130.4017 },
];

const ALIASES: Record<string, string[]> = {
  도쿄: ['tokyo', '신주쿠', '시부야', '츠키지', '긴자'],
  오사카: ['osaka', '난바', '도톤보리', '신세카이', '신사이바시'],
  서울: ['seoul', '종로', '광장시장', '안국', '을지로'],
  후쿠오카: ['fukuoka', '하카타', '나카스', '텐진'],
};

export function searchMockPlaces(query: string): Place[] {
  const q = query.trim().toLowerCase();
  if (!q) return MOCK_PLACES;
  const tokens = q.split(/\s+/);
  const scored = MOCK_PLACES.map(p => {
    const hay = [p.name, p.city, p.category, p.address, p.cuisine ?? '', ...(ALIASES[p.city] ?? [])].join(' ').toLowerCase();
    const score = tokens.reduce((s, t) => s + (hay.includes(t) ? 1 : 0), 0);
    return { p, score };
  }).filter(x => x.score > 0);
  scored.sort((a, b) => b.score - a.score || (b.p.rating ?? 0) - (a.p.rating ?? 0));
  return scored.map(x => x.p);
}

export function getMockPlace(id: string): Place | undefined {
  return MOCK_PLACES.find(p => p.id === id);
}
