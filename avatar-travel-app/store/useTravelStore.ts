import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getProduct } from '@/constants/products';
import type { DiaryEntry, Photo, Purchase, Trip } from '@/lib/types';

export interface RecentPlace {
  id: string;
  name: string;
  city: string;
}

interface TravelState {
  avatarName: string;
  avatarColor: string;

  /** 보유 아이템 */
  hasCamera: boolean;
  filmLeft: number;
  purchases: Purchase[];

  trips: Trip[];
  photos: Photo[];
  diary: DiaryEntry[];
  recentPlaces: RecentPlace[];

  setAvatar: (p: { name?: string; color?: string }) => void;
  /** 검증된 결제만 넘겨 주세요. 같은 paymentId 는 한 번만 지급합니다. */
  grantPurchase: (purchase: Purchase) => boolean;
  /** 카메라가 있고 필름이 남았을 때만 1컷 소모하고 true */
  consumeFilmShot: () => boolean;
  refundFilmShot: () => void;

  saveTrip: (trip: Trip) => void;
  deleteTrip: (id: string) => void;
  addPhoto: (photo: Photo) => void;
  updatePhoto: (id: string, patch: Partial<Photo>) => void;
  removePhoto: (id: string) => void;
  addDiary: (entry: DiaryEntry) => void;
  rememberPlace: (p: RecentPlace) => void;
  resetAll: () => void;
}

const initial = {
  avatarName: '나무',
  avatarColor: '#E4572E',
  hasCamera: false,
  filmLeft: 0,
  purchases: [] as Purchase[],
  trips: [] as Trip[],
  photos: [] as Photo[],
  diary: [] as DiaryEntry[],
  recentPlaces: [] as RecentPlace[],
};

export const useTravelStore = create<TravelState>()(
  persist(
    (set, get) => ({
      ...initial,

      setAvatar: ({ name, color }) =>
        set(s => ({ avatarName: name?.trim() || s.avatarName, avatarColor: color ?? s.avatarColor })),

      grantPurchase: purchase => {
        if (get().purchases.some(p => p.paymentId === purchase.paymentId)) return false;
        const product = getProduct(purchase.productId);
        if (!product) return false;
        set(s => ({
          purchases: [purchase, ...s.purchases],
          hasCamera: s.hasCamera || product.id === 'vintage-35mm-camera',
          filmLeft: s.filmLeft + (product.cuts ?? 0),
        }));
        return true;
      },

      consumeFilmShot: () => {
        const { hasCamera, filmLeft } = get();
        if (!hasCamera || filmLeft <= 0) return false;
        set({ filmLeft: filmLeft - 1 });
        return true;
      },
      refundFilmShot: () => set(s => ({ filmLeft: s.filmLeft + 1 })),

      saveTrip: trip =>
        set(s => {
          const rest = s.trips.filter(t => t.id !== trip.id);
          return { trips: [...rest, trip].sort((a, b) => a.departAt.localeCompare(b.departAt)) };
        }),
      deleteTrip: id => set(s => ({ trips: s.trips.filter(t => t.id !== id) })),

      addPhoto: photo => set(s => ({ photos: [photo, ...s.photos] })),
      updatePhoto: (id, patch) => set(s => ({ photos: s.photos.map(p => (p.id === id ? { ...p, ...patch } : p)) })),
      removePhoto: id => set(s => ({ photos: s.photos.filter(p => p.id !== id) })),

      addDiary: entry => set(s => ({ diary: [entry, ...s.diary] })),
      rememberPlace: p => set(s => ({ recentPlaces: [p, ...s.recentPlaces.filter(r => r.id !== p.id)].slice(0, 12) })),

      resetAll: () => set({ ...initial }),
    }),
    {
      name: 'daniyeoolge-store-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
      partialize: s => ({
        avatarName: s.avatarName,
        avatarColor: s.avatarColor,
        hasCamera: s.hasCamera,
        filmLeft: s.filmLeft,
        purchases: s.purchases,
        trips: s.trips,
        photos: s.photos,
        diary: s.diary,
        recentPlaces: s.recentPlaces,
      }),
    },
  ),
);

export const selectCanShoot = (s: TravelState) => s.hasCamera && s.filmLeft > 0;
