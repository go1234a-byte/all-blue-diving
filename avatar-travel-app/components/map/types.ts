import type { Place } from '@/lib/types';

export interface TravelMapProps {
  places: Place[];
  selectedId?: string;
  onSelect: (place: Place) => void;
  center: { lat: number; lng: number };
}
