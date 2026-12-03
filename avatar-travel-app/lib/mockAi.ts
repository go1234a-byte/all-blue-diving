import type { DiaryResult, MenuItem, OrderLine, Place } from './types';

/**
 * Claude API 를 쓸 수 없을 때의 시뮬레이션.
 * 서버(app/api/*)와 앱(services/ai.ts) 양쪽에서 같은 함수를 씁니다.
 */

type MenuSeed = Omit<MenuItem, 'reason'> & { keywords: string[] };

const MENU_BOOK: Record<string, MenuSeed[]> = {
  ramen: [
    { name: '돈코츠 라멘', description: '진하게 우린 돼지 사골 국물에 얇은 면', price: '¥1,180', emoji: '🍜', keywords: ['국물', '돈코츠', '진한'] },
    { name: '츠케멘 (반숙 달걀 추가)', description: '굵은 면을 진한 소스에 찍어 먹는 라멘', price: '¥1,350', emoji: '🥢', keywords: ['츠케멘', '찍어', '달걀', '면'] },
    { name: '가에다마 세트', description: '면 추가가 포함된 든든한 세트', price: '¥1,410', emoji: '🍥', keywords: ['면 추가', '가에다마', '양'] },
  ],
  sushi: [
    { name: '오마카세 니기리 12관', description: '그날 들어온 생선으로 쥐어 주는 세트', price: '¥4,400', emoji: '🍣', keywords: ['오마카세', '세트', '카운터'] },
    { name: '오토로 니기리', description: '참치 뱃살의 가장 기름진 부위', price: '¥1,100', emoji: '🐟', keywords: ['오토로', '참치', '뱃살'] },
    { name: '해산물 지라시동', description: '밥 위에 회를 듬뿍 올린 덮밥', price: '¥2,800', emoji: '🍱', keywords: ['덮밥', '해산물'] },
  ],
  gyukatsu: [
    { name: '규카츠 정식 130g', description: '겉바속레어 소고기 커틀릿, 화로에 구워 먹기', price: '¥1,930', emoji: '🥩', keywords: ['바삭', '레어', '화로'] },
    { name: '규카츠 + 토로로 정식', description: '마즙을 곁들인 정식', price: '¥2,180', emoji: '🍚', keywords: ['토로로', '마'] },
    { name: '규카츠 더블 260g', description: '두 배로 즐기는 규카츠', price: '¥2,930', emoji: '🔥', keywords: ['양', '두 배'] },
  ],
  kushikatsu: [
    { name: '원조 쿠시카츠 모둠 12종', description: '소고기·연근·새우 등 바삭한 꼬치 튀김', price: '¥2,500', emoji: '🍢', keywords: ['꼬치', '모둠', '연근'] },
    { name: '소고기 쿠시카츠 3개', description: '가게 이름을 건 대표 꼬치', price: '¥450', emoji: '🥩', keywords: ['소고기'] },
    { name: '도테야키', description: '된장에 졸인 소 힘줄 조림', price: '¥550', emoji: '🍲', keywords: ['하이볼', '안주'] },
  ],
  butaman: [
    { name: '부타망 2개', description: '갓 쪄낸 폭신한 돼지고기 찐빵', price: '¥420', emoji: '🥟', keywords: ['부타망', '폭신', '육즙'] },
    { name: '슈마이 6개', description: '탱글한 돼지고기 슈마이', price: '¥420', emoji: '🥠', keywords: ['슈마이'] },
    { name: '아이스 캔디 (팥)', description: '여름 한정 인기 아이스바', price: '¥200', emoji: '🍡', keywords: ['아이스'] },
  ],
  omurice: [
    { name: '치킨 오므라이스', description: '케첩 치킨라이스를 부드러운 달걀로 감싼 원조 메뉴', price: '¥980', emoji: '🍳', keywords: ['오므라이스', '원조', '치킨'] },
    { name: '비프 오므라이스', description: '데미글라스 소스를 듬뿍', price: '¥1,180', emoji: '🍛', keywords: ['소스'] },
    { name: '카니크림 고로케', description: '게살 크림 고로케', price: '¥880', emoji: '🦀', keywords: ['고로케'] },
  ],
  cafe: [
    { name: '핸드드립 싱글 오리진', description: '산미가 산뜻한 오늘의 원두', price: '¥650', emoji: '☕', keywords: ['핸드드립', '싱글', '산뜻'] },
    { name: '뉴올리언스 아이스 커피', description: '치커리를 넣은 달콤한 콜드브루 라테', price: '¥640', emoji: '🧋', keywords: ['뉴올리언스', '아이스', '달달'] },
    { name: '리에주 와플', description: '진주 설탕이 씹히는 와플', price: '¥480', emoji: '🧇', keywords: ['디저트', '와플'] },
  ],
  bindaetteok: [
    { name: '녹두 빈대떡', description: '맷돌로 간 녹두를 바로 부친 두툼한 빈대떡', price: '5,000원', emoji: '🥞', keywords: ['녹두', '빈대떡', '맷돌'] },
    { name: '고기 완자전', description: '고기를 듬뿍 넣은 동그랑땡', price: '3,000원', emoji: '🧆', keywords: ['전'] },
    { name: '생막걸리', description: '빈대떡과 찰떡궁합', price: '4,000원', emoji: '🍶', keywords: ['막걸리'] },
  ],
  naengmyeon: [
    { name: '평양냉면 (물)', description: '메밀향 짙은 슴슴한 육수 냉면', price: '16,000원', emoji: '🍜', keywords: ['육수', '메밀', '슴슴'] },
    { name: '불고기', description: '달큰하게 재운 소불고기', price: '42,000원', emoji: '🥩', keywords: ['불고기'] },
    { name: '비빔냉면', description: '새콤달콤한 양념 냉면', price: '16,000원', emoji: '🌶️', keywords: ['양념'] },
  ],
  bakery: [
    { name: '쪽파 크림치즈 베이글', description: '쫀득한 베이글에 쪽파 크림치즈', price: '6,800원', emoji: '🥯', keywords: ['쪽파', '크림치즈', '쫀득'] },
    { name: '감자 치즈 베이글', description: '감자와 치즈가 들어간 고소한 베이글', price: '5,900원', emoji: '🥔', keywords: ['고소'] },
    { name: '아이스 라테', description: '베이글과 잘 어울리는 고소한 라테', price: '5,500원', emoji: '🥛', keywords: ['라테'] },
  ],
};

const GENERIC: MenuSeed[] = [
  { name: '오늘의 셰프 추천 정식', description: '그날 가장 신선한 재료로 만든 정식', price: '₩15,000', emoji: '🍽️', keywords: ['추천', '정식'] },
  { name: '시그니처 메인 요리', description: '리뷰에서 가장 많이 언급된 대표 메뉴', price: '₩18,000', emoji: '⭐', keywords: ['대표', '맛있'] },
  { name: '디저트 세트', description: '식사 뒤 달콤한 마무리', price: '₩7,000', emoji: '🍰', keywords: ['디저트'] },
];

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function guessCuisine(place: Place): string {
  if (place.cuisine && MENU_BOOK[place.cuisine]) return place.cuisine;
  const text = `${place.name} ${place.category}`.toLowerCase();
  if (/라멘|ramen|츠케멘|국수|noodle/.test(text)) return 'ramen';
  if (/스시|초밥|sushi/.test(text)) return 'sushi';
  if (/카페|커피|cafe|coffee/.test(text)) return 'cafe';
  if (/베이글|빵|bakery|bread/.test(text)) return 'bakery';
  if (/냉면/.test(text)) return 'naengmyeon';
  return '';
}

export function mockMenus(place: Place): MenuItem[] {
  const seeds = MENU_BOOK[guessCuisine(place)] ?? GENERIC;
  const reviewText = place.reviews.map(r => r.text).join(' ');
  return seeds.map(seed => {
    const hit = place.reviews.find(r => seed.keywords.some(k => r.text.includes(k)));
    const reason = hit
      ? `리뷰에서 "${hit.text.slice(0, 34)}${hit.text.length > 34 ? '…' : ''}"라는 말이 있었어요.`
      : reviewText
        ? `${place.name}의 리뷰 분위기와 잘 맞는 메뉴예요.`
        : '처음 가는 가게에서 실패 없는 선택이에요.';
    const { keywords: _k, ...item } = seed;
    return { ...item, reason };
  });
}

export function mockOrder(place: Place, menu: MenuItem, avatarName: string): OrderLine[] {
  const greetings = ['いらっしゃいませ! 어서 오세요!', '어서 오세요~ 몇 분이세요?', '반갑습니다! 이쪽 자리로 앉으세요.'];
  const g = greetings[hash(place.id) % greetings.length];
  return [
    { speaker: 'staff', text: g },
    { speaker: 'avatar', text: `한 명이에요! 저는 ${avatarName}예요.` },
    { speaker: 'staff', text: '주문 도와드릴게요. 뭐로 하시겠어요?' },
    { speaker: 'avatar', text: `${menu.name} 하나 주세요! 리뷰 보고 꼭 먹어 보고 싶었어요.` },
    { speaker: 'staff', text: `${menu.name} 하나요. 금방 준비해 드릴게요!` },
  ];
}

export function mockDiary(place: Place, menu: MenuItem): DiaryResult {
  const h = hash(place.id + menu.name);
  const taste = 4 + (h % 2);
  const lines = [
    `${place.name}에서 ${menu.name}! 한 입 먹자마자 여기까지 온 보람이 있었어.`,
    `${menu.name}, 리뷰대로였어. ${menu.description}이 입안 가득 퍼졌어.`,
    `줄 선 시간이 하나도 안 아까운 ${menu.name}. 다음엔 꼭 같이 오자!`,
  ];
  const moods: DiaryResult['mood'][] = ['happy', 'wow', 'cozy', 'full'];
  return {
    title: `${place.city} ${menu.name}`,
    taste,
    diary: lines[h % lines.length],
    mood: moods[h % moods.length],
  };
}
