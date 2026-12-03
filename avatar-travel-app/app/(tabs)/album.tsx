import { Image } from 'expo-image';
import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';

import { FilmFrame } from '@/components/camera/FilmFrame';
import { Card, Screen } from '@/components/ui/Screen';
import { toast } from '@/components/ui/Toast';
import { filmStamp, koDateTime } from '@/lib/date';
import type { Photo } from '@/lib/types';
import { SOURCE_LABEL } from '@/services/ai';
import { deleteCapture, saveToGallery } from '@/services/media';
import { useTravelStore } from '@/store/useTravelStore';

export default function AlbumScreen() {
  const [tab, setTab] = useState<'photos' | 'diary'>('photos');
  const photos = useTravelStore(s => s.photos);
  const diary = useTravelStore(s => s.diary);
  const color = useTravelStore(s => s.avatarColor);
  const [open, setOpen] = useState<Photo | null>(null);
  const { width } = useWindowDimensions();
  const tileW = Math.floor((Math.min(width, 720) - 40 - 12) / 2);

  return (
    <Screen title="내 앨범" subtitle={`필름 사진 ${photos.length}장 · 여행 일기 ${diary.length}개`}>
      <View className="flex-row rounded-2xl bg-white p-1">
        {(['photos', 'diary'] as const).map(t => (
          <Pressable key={t} onPress={() => setTab(t)} className={`flex-1 items-center rounded-xl py-2.5 ${tab === t ? 'bg-ink' : ''}`}>
            <Text className={`font-bold ${tab === t ? 'text-white' : 'text-muted'}`}>{t === 'photos' ? '🎞️ 필름 사진' : '✍️ 여행 일기'}</Text>
          </Pressable>
        ))}
      </View>

      {tab === 'photos' ? (
        photos.length === 0 ? (
          <Card className="items-center gap-2 py-10">
            <Text className="text-3xl">🎞️</Text>
            <Text className="font-bold text-ink">아직 찍은 사진이 없어요</Text>
            <Text className="text-center text-[13px] text-muted">상점에서 카메라와 필름을 산 뒤{'\n'}지도나 식당에서 '필름 찍기'를 눌러 보세요.</Text>
          </Card>
        ) : (
          <View className="flex-row flex-wrap gap-3">
            {photos.map(p => (
              <Pressable key={p.id} onPress={() => setOpen(p)} className="rounded-md bg-white p-1.5 pb-6" style={{ width: tileW, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, elevation: 3 }}>
                <PhotoImage photo={p} width={tileW - 12} color={color} />
                <Text className="mt-1.5 text-[11px] font-semibold text-ink" numberOfLines={1}>{p.placeName}</Text>
                {p.savedToGallery && <Text className="absolute bottom-1.5 right-2 text-[10px] text-sea">갤러리 저장됨</Text>}
              </Pressable>
            ))}
          </View>
        )
      ) : diary.length === 0 ? (
        <Card className="items-center gap-2 py-10">
          <Text className="text-3xl">✍️</Text>
          <Text className="font-bold text-ink">아직 일기가 없어요</Text>
          <Text className="text-center text-[13px] text-muted">지도에서 식당에 들어가 메뉴를 주문하면{'\n'}아바타가 먹고 한 줄 일기를 남겨요.</Text>
        </Card>
      ) : (
        diary.map(d => (
          <Card key={d.id} className="gap-1.5">
            <Text className="text-[11px] text-muted">{koDateTime(d.createdAt)} · {d.city} · {d.placeName}</Text>
            <Text className="text-base font-extrabold text-ink">{d.emoji} {d.title}</Text>
            <Text style={{ color: '#F2B134' }}>{'★'.repeat(d.taste)}{'☆'.repeat(5 - d.taste)} <Text className="text-[12px] text-muted">{d.menu}</Text></Text>
            <Text className="text-[14px] leading-6 text-ink">"{d.diary}"</Text>
            <Text className="text-[10px] text-muted">{SOURCE_LABEL[d.source]}</Text>
          </Card>
        ))
      )}

      {open && <PhotoViewer photo={open} color={color} onClose={() => setOpen(null)} />}
    </Screen>
  );
}

function PhotoImage({ photo, width, color }: { photo: Photo; width: number; color: string }) {
  const height = Math.round((width * 2) / 3);
  if (photo.uri) return <Image source={{ uri: photo.uri }} style={{ width, height }} contentFit="cover" />;
  return <FilmFrame scene={photo.scene} width={width} date={new Date(photo.takenAt)} color={color} />;
}

function PhotoViewer({ photo, color, onClose }: { photo: Photo; color: string; onClose: () => void }) {
  const { width } = useWindowDimensions();
  const w = Math.min(width - 40, 640);
  const renderRef = useRef<ComponentRef<typeof View>>(null);
  const updatePhoto = useTravelStore(s => s.updatePhoto);
  const removePhoto = useTravelStore(s => s.removePhoto);
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    let uri = photo.uri;
    if (!uri) {
      // 웹 등에서 파일 없이 저장된 사진: 지금 다시 그려서 캡처
      try {
        uri = await captureRef(renderRef, { format: 'jpg', quality: 0.92, result: Platform.OS === 'web' ? 'data-uri' : 'tmpfile' });
      } catch {
        uri = undefined;
      }
    }
    if (!uri) {
      setBusy(false);
      toast('사진 파일을 만들지 못했어요.', 'error');
      return;
    }
    const r = await saveToGallery(uri, `daniyeoolge-${filmStamp(new Date(photo.takenAt)).replace(/[' ]/g, '')}-${photo.id.slice(-4)}`);
    setBusy(false);
    if (r.ok) {
      updatePhoto(photo.id, { savedToGallery: true });
      toast(Platform.OS === 'web' ? '사진을 내려받았어요' : '갤러리(카메라 롤)에 저장했어요 📲', 'success');
    } else toast(r.reason, 'error');
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center bg-black/85 p-5">
        <View className="rounded-md bg-white p-3 pb-10">
          {photo.uri ? (
            <Image source={{ uri: photo.uri }} style={{ width: w, height: (w * 2) / 3 }} contentFit="cover" />
          ) : (
            <FilmFrame ref={renderRef} scene={photo.scene} width={w} date={new Date(photo.takenAt)} color={color} />
          )}
          <Text className="absolute bottom-3 left-4 text-[13px] font-semibold text-ink">{photo.placeName}</Text>
          <Text className="absolute bottom-3 right-4 text-[11px] text-muted">{koDateTime(photo.takenAt)}</Text>
        </View>
        <View className="mt-6 w-full max-w-[640px] flex-row gap-3">
          <Pressable
            onPress={() => {
              deleteCapture(photo.uri);
              removePhoto(photo.id);
              onClose();
              toast('사진을 지웠어요.');
            }}
            className="items-center rounded-2xl bg-white/10 px-4 py-3.5"
          >
            <Text className="font-bold text-[#FF8A80]">삭제</Text>
          </Pressable>
          <Pressable onPress={download} disabled={busy} className="flex-1 items-center rounded-2xl bg-film py-3.5">
            <Text className="font-bold text-ink">{busy ? '저장 중…' : Platform.OS === 'web' ? '⬇️ 내려받기' : '⬇️ 갤러리에 저장'}</Text>
          </Pressable>
          <Pressable onPress={onClose} className="items-center rounded-2xl bg-white/10 px-4 py-3.5">
            <Text className="font-bold text-white">닫기</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
