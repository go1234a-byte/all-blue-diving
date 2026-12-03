import { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import type { TravelMapProps } from './types';

/** 네이티브 지도 (Android: Google 지도, iOS: Apple 지도) */
export function TravelMap({ places, selectedId, onSelect, center }: TravelMapProps) {
  const ref = useRef<MapView>(null);

  useEffect(() => {
    if (!places.length) return;
    ref.current?.fitToCoordinates(
      places.map(p => ({ latitude: p.lat, longitude: p.lng })),
      { edgePadding: { top: 120, right: 50, bottom: 60, left: 50 }, animated: true },
    );
  }, [places]);

  useEffect(() => {
    const p = places.find(x => x.id === selectedId);
    if (p) ref.current?.animateToRegion({ latitude: p.lat, longitude: p.lng, latitudeDelta: 0.012, longitudeDelta: 0.012 }, 500);
  }, [selectedId, places]);

  return (
    <MapView
      ref={ref}
      style={{ flex: 1 }}
      initialRegion={{ latitude: center.lat, longitude: center.lng, latitudeDelta: 0.12, longitudeDelta: 0.12 }}
      showsPointsOfInterests={false}
      toolbarEnabled={false}
    >
      {places.map(p => (
        <Marker key={p.id} coordinate={{ latitude: p.lat, longitude: p.lng }} onPress={() => onSelect(p)} tracksViewChanges={false}>
          <View className="items-center">
            <View className={`rounded-full border-2 border-white px-2 py-1 ${p.id === selectedId ? 'bg-brand' : 'bg-ink'}`}>
              <Text className="text-[11px] font-bold text-white">{p.rating ? `★ ${p.rating.toFixed(1)}` : '🍽'}</Text>
            </View>
            <View style={{ width: 0, height: 0, borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 6, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderTopColor: p.id === selectedId ? '#E4572E' : '#1B2236' }} />
          </View>
        </Marker>
      ))}
    </MapView>
  );
}
