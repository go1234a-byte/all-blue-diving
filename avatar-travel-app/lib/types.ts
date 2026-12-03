export type AvatarState = 'idle' | 'walking' | 'eating' | 'camera';

export type MockScene = 'street' | 'restaurant' | 'cafe';

/** 장면 배경: 실제 사진(스트리트 뷰·식당 사진) 또는 키가 없을 때 쓰는 SVG 배경 */
export type Backdrop =
  | { kind: 'image'; uri: string; credit?: string }
  | { kind: 'mock'; scene: MockScene; label?: string; tint?: string };

export interface Review {
  author: string;
  rating: number;
  text: string;
  when?: string;
}

export interface Place {
  id: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  rating?: number;
  ratingCount?: number;
  category: string;
  priceLevel?: string;
  photos: string[];
  reviews: Review[];
  source: 'google' | 'mock';
  /** Mock 배경 종류와 색 */
  mockScene?: MockScene;
  tint?: string;
  /** Mock 메뉴 힌트 (예: ramen, sushi) */
  cuisine?: string;
  currency?: 'JPY' | 'KRW' | 'USD';
}

export interface MenuItem {
  name: string;
  description: string;
  price: string;
  emoji: string;
  reason: string;
}

export interface OrderLine {
  speaker: 'avatar' | 'staff';
  text: string;
}

export interface DiaryResult {
  title: string;
  taste: number; // 1~5
  diary: string; // 한 줄 일기
  mood: 'happy' | 'wow' | 'cozy' | 'full';
}

export interface DiaryEntry extends DiaryResult {
  id: string;
  placeId: string;
  placeName: string;
  city: string;
  menu: string;
  emoji: string;
  createdAt: string;
  source: AiSource;
}

export type AiSource = 'claude' | 'mock' | 'mock-offline';

export interface SceneSnapshot {
  backdrop: Backdrop;
  avatarState: AvatarState;
  food?: string;
  caption?: string;
}

export interface Photo {
  id: string;
  /** 기기에 저장된 jpg 파일. 웹처럼 캡처가 안 되는 환경에서는 비어 있고 scene 으로 다시 그림 */
  uri?: string;
  takenAt: string;
  placeName: string;
  scene: SceneSnapshot;
  savedToGallery?: boolean;
}

export interface ChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

export interface TripRestaurant {
  id?: string;
  name: string;
}

export interface Trip {
  id: string;
  city: string;
  /** 출발 시각 (ISO, 기기 시간대) */
  departAt: string;
  restaurants: TripRestaurant[];
  checklist: ChecklistItem[];
  notificationIds: string[];
  notifyTimes: string[];
  createdAt: string;
}

export interface Purchase {
  paymentId: string;
  productId: string;
  productName: string;
  amount: number;
  method: string;
  mode: 'live' | 'mock';
  paidAt: string;
}
