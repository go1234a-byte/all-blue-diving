import type { ConfigContext, ExpoConfig } from 'expo/config';

// app.json 을 기본으로 쓰고, Google Maps 키만 .env 에서 넣어 줍니다.
export default ({ config }: ConfigContext): ExpoConfig => {
  const mapsKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? '';
  return {
    ...(config as ExpoConfig),
    android: {
      ...config.android,
      config: { ...config.android?.config, googleMaps: { apiKey: mapsKey } },
    },
    ios: {
      ...config.ios,
      config: { ...config.ios?.config, googleMapsApiKey: mapsKey },
    },
  };
};
