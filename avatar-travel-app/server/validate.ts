import type { MenuItem, Place } from '@/lib/types';

/** 앱이 보낸 장소 정보를 필요한 만큼만 받아들이고 길이를 제한합니다. */
export function readPlace(input: unknown): Place | null {
  const p = input as Partial<Place> | null;
  if (!p || typeof p.name !== 'string' || !p.name.trim()) return null;
  const s = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  return {
    id: s(p.id, 200) || 'unknown',
    name: s(p.name, 120),
    address: s(p.address, 200),
    city: s(p.city, 60),
    lat: Number(p.lat) || 0,
    lng: Number(p.lng) || 0,
    rating: typeof p.rating === 'number' ? p.rating : undefined,
    ratingCount: typeof p.ratingCount === 'number' ? p.ratingCount : undefined,
    category: s(p.category, 60) || '식당',
    cuisine: s(p.cuisine, 30) || undefined,
    photos: [],
    reviews: Array.isArray(p.reviews)
      ? p.reviews.slice(0, 5).map(r => ({ author: s(r?.author, 60), rating: Number(r?.rating) || 0, text: s(r?.text, 600) }))
      : [],
    source: p.source === 'google' ? 'google' : 'mock',
  };
}

export function readMenu(input: unknown): MenuItem | null {
  const m = input as Partial<MenuItem> | null;
  if (!m || typeof m.name !== 'string') return null;
  const s = (v: unknown, max: number) => (typeof v === 'string' ? v.slice(0, max) : '');
  return { name: s(m.name, 80), description: s(m.description, 120), price: s(m.price, 30), emoji: s(m.emoji, 8), reason: s(m.reason, 160) };
}

export const bad = (message: string, status = 400) => Response.json({ error: message }, { status });
