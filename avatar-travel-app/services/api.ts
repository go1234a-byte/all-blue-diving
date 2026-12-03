import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * 서버 API 라우트 주소.
 * - EXPO_PUBLIC_API_BASE_URL 이 있으면 그 주소 (배포 서버)
 * - 웹: 같은 출처('')
 * - 개발 중 네이티브: Metro 개발 서버 (Constants.expoConfig.hostUri)
 */
export function apiBase(): string | null {
  const env = process.env.EXPO_PUBLIC_API_BASE_URL;
  if (env) return env.replace(/\/$/, '');
  if (Platform.OS === 'web') return '';
  const host = Constants.expoConfig?.hostUri;
  return host ? `http://${host}` : null;
}

export async function postJSON<T>(path: string, body: unknown, timeoutMs = 30000): Promise<{ status: number; data: T }> {
  const base = apiBase();
  if (base === null) throw new Error('API 서버 주소를 알 수 없어요.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    const data = (await res.json()) as T;
    return { status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

export async function getJSON<T>(path: string, timeoutMs = 6000): Promise<T> {
  const base = apiBase();
  if (base === null) throw new Error('API 서버 주소를 알 수 없어요.');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${base}${path}`, { signal: ctrl.signal });
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}
