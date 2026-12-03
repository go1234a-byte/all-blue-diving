/**
 * 필름 사진 보관과 갤러리 저장.
 * - 캡처 파일(캐시)을 앱 문서 폴더로 옮겨 앱을 다시 켜도 앨범에 남게 합니다.
 * - 갤러리 저장은 expo-media-library 의 Asset.create (SDK 58 API)
 */
import { Directory, File, Paths } from 'expo-file-system';
import { Asset, requestPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';

const DIR_NAME = 'film-photos';

export async function keepCapture(tmpUri: string, id: string): Promise<string> {
  if (Platform.OS === 'web') return tmpUri;
  try {
    const dir = new Directory(Paths.document, DIR_NAME);
    if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
    const dest = new File(dir, `${id}.jpg`);
    await new File(tmpUri).copy(dest);
    return dest.uri;
  } catch {
    return tmpUri;
  }
}

export function deleteCapture(uri?: string) {
  if (!uri || Platform.OS === 'web') return;
  try {
    const f = new File(uri);
    if (f.exists) f.delete();
  } catch { /* 이미 없음 */ }
}

export type SaveResult = { ok: true } | { ok: false; reason: string };

export async function saveToGallery(uri: string, fileName: string): Promise<SaveResult> {
  if (Platform.OS === 'web') {
    try {
      const a = document.createElement('a');
      a.href = uri;
      a.download = `${fileName}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return { ok: true };
    } catch {
      return { ok: false, reason: '브라우저에서 내려받지 못했어요.' };
    }
  }
  const perm = await requestPermissionsAsync(true);
  if (!perm.granted) return { ok: false, reason: '사진 저장 권한이 필요해요. 설정에서 허용해 주세요.' };
  try {
    await Asset.create(uri);
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: `갤러리에 저장하지 못했어요 (${(e as Error).message})` };
  }
}
