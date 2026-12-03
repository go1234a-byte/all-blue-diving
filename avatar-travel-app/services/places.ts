/**
 * Google Places API (New) + Street View Static API.
 * EXPO_PUBLIC_GOOGLE_MAPS_API_KEY 가 없거나 요청이 실패하면 lib/mockData 를 씁니다.
 */
import { getMockPlace, MOCK_PLACES, searchMockPlaces } from '@/lib/mockData';
import type { Backdrop, Place, Review } from '@/lib/types';

const KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
export const googleEnabled = () => KEY.length > 0;

const FIELDS = [
  'id', 'displayName', 'formattedAddress', 'location', 'rating', 'userRatingCount',
  'photos', 'reviews', 'primaryTypeDisplayName', 'priceLevel', 'addressComponents',
];

type GPlace = {
  id: string;
  displayName?: { text: string };
  formattedAddress?: string;
  location?: { latitude: number; longitude: number };
  rating?: number;
  userRatingCount?: number;
  photos?: { name: string }[];
  reviews?: { rating?: number; relativePublishTimeDescription?: string; text?: { text: string }; originalText?: { text: string }; authorAttribution?: { displayName?: string } }[];
  primaryTypeDisplayName?: { text: string };
  priceLevel?: string;
  addressComponents?: { longText: string; types: string[] }[];
};

const cache = new Map<string, Place>();

export function photoUrl(photoName: string, maxWidth = 1000): string {
  return `https://places.googleapis.com/v1/${photoName}/media?maxWidthPx=${maxWidth}&key=${KEY}`;
}

function cityOf(g: GPlace): string {
  const c = g.addressComponents?.find(a => a.types.includes('locality')) ?? g.addressComponents?.find(a => a.types.includes('administrative_area_level_1'));
  return c?.longText ?? '';
}

function toPlace(g: GPlace): Place {
  const reviews: Review[] = (g.reviews ?? []).map(r => ({
    author: r.authorAttribution?.displayName ?? '방문자',
    rating: r.rating ?? 0,
    text: r.text?.text ?? r.originalText?.text ?? '',
    when: r.relativePublishTimeDescription,
  })).filter(r => r.text);
  const category = g.primaryTypeDisplayName?.text ?? '식당';
  const isCafe = /카페|커피|cafe|coffee|베이커리|bakery/i.test(category);
  return {
    id: g.id,
    name: g.displayName?.text ?? '이름 없는 가게',
    address: g.formattedAddress ?? '',
    city: cityOf(g),
    lat: g.location?.latitude ?? 0,
    lng: g.location?.longitude ?? 0,
    rating: g.rating,
    ratingCount: g.userRatingCount,
    category,
    priceLevel: g.priceLevel,
    photos: (g.photos ?? []).slice(0, 6).map(p => photoUrl(p.name)),
    reviews,
    source: 'google',
    mockScene: isCafe ? 'cafe' : 'restaurant',
  };
}

async function google<T>(url: string, init: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10000);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal });
    if (!res.ok) throw new Error(`Places API ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export interface SearchResult {
  places: Place[];
  source: 'google' | 'mock';
  notice?: string;
}

/** 도시나 식당 이름으로 검색 (예: "도쿄 라멘", "이치란") */
export async function searchPlaces(query: string, near?: { lat: number; lng: number }): Promise<SearchResult> {
  if (googleEnabled() && query.trim()) {
    try {
      const data = await google<{ places?: GPlace[] }>('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': KEY,
          'X-Goog-FieldMask': FIELDS.map(f => `places.${f}`).join(','),
        },
        body: JSON.stringify({
          textQuery: /맛집|식당|카페|라멘|스시|restaurant|food|cafe/i.test(query) ? query : `${query} 맛집`,
          languageCode: 'ko',
          pageSize: 15,
          ...(near ? { locationBias: { circle: { center: { latitude: near.lat, longitude: near.lng }, radius: 20000 } } } : {}),
        }),
      });
      const places = (data.places ?? []).map(toPlace);
      places.forEach(p => cache.set(p.id, p));
      return { places, source: 'google' };
    } catch (e) {
      const found = searchMockPlaces(query);
      return { places: found.length ? found : MOCK_PLACES, source: 'mock', notice: `Google 검색에 실패해 예시 데이터를 보여줘요 (${(e as Error).message})` };
    }
  }
  const found = searchMockPlaces(query);
  return {
    places: found.length ? found : MOCK_PLACES,
    source: 'mock',
    notice: found.length ? undefined : `"${query}" 예시 데이터가 없어 전체 목록을 보여줘요`,
  };
}

export async function getPlace(id: string): Promise<Place | null> {
  const mock = getMockPlace(id);
  if (mock) return mock;
  const hit = cache.get(id);
  if (hit) return hit;
  if (!googleEnabled()) return null;
  try {
    const g = await google<GPlace>(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}?languageCode=ko`, {
      headers: { 'X-Goog-Api-Key': KEY, 'X-Goog-FieldMask': FIELDS.join(',') },
    });
    const p = toPlace(g);
    cache.set(p.id, p);
    return p;
  } catch {
    return null;
  }
}

export function rememberPlace(p: Place) {
  cache.set(p.id, p);
}

/** 가게 앞 거리 배경: 스트리트 뷰 → 가게 사진 → SVG 배경 순서로 고릅니다. */
export async function streetBackdrop(place: Place): Promise<Backdrop> {
  if (googleEnabled() && place.source === 'google') {
    try {
      const meta = await google<{ status: string }>(
        `https://maps.googleapis.com/maps/api/streetview/metadata?location=${place.lat},${place.lng}&radius=60&source=outdoor&key=${KEY}`,
        {},
      );
      if (meta.status === 'OK') {
        return {
          kind: 'image',
          uri: `https://maps.googleapis.com/maps/api/streetview?size=640x400&scale=2&location=${place.lat},${place.lng}&radius=60&fov=85&pitch=4&source=outdoor&key=${KEY}`,
          credit: 'Google Street View',
        };
      }
    } catch { /* 사진으로 */ }
    if (place.photos[0]) return { kind: 'image', uri: place.photos[0], credit: 'Google 지도 사진' };
  }
  return { kind: 'mock', scene: 'street', label: place.name, tint: place.tint };
}

/** 식당 안 배경: 가게 사진(두 번째 사진이 내부인 경우가 많음) → SVG 배경 */
export function interiorBackdrop(place: Place): Backdrop {
  const uri = place.photos[1] ?? place.photos[0];
  if (uri) return { kind: 'image', uri, credit: 'Google 지도 사진' };
  return { kind: 'mock', scene: place.mockScene === 'cafe' ? 'cafe' : 'restaurant', label: place.name, tint: place.tint };
}
