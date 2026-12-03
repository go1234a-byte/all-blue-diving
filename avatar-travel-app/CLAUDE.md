# 다녀올게 — 2D 아바타 가상 여행 앱

내 2D 아바타가 실제 장소(구글 스트리트 뷰·식당 사진) 위를 대신 여행하고, 실제 식당에 들어가 주문하고 먹고, 필름 카메라로 사진을 남기는 모바일 앱.

## 기술 스택

| 영역 | 사용 |
| --- | --- |
| 앱 | Expo SDK 58, React Native 0.88, TypeScript, Expo Router (파일 라우팅) |
| 스타일·애니메이션 | NativeWind 4 (Tailwind 3), React Native Reanimated 4, react-native-svg |
| 상태 | Zustand 5 + AsyncStorage (`persist`) |
| 지도·장소 | react-native-maps, Google Places API (New), Street View Static API |
| AI | Anthropic Claude API (`@anthropic-ai/sdk`, 모델 `claude-opus-5-5`) — **서버 API 라우트에서만** 호출 |
| 알림 | expo-notifications (로컬 예약 알림) |
| 결제 | 포트원 V2 (`@portone/react-native-sdk`, 웹은 `@portone/browser-sdk`) + 서버 결제 검증 |
| 사진 | react-native-view-shot 캡처 → expo-file-system 보관 → expo-media-library 갤러리 저장 |

## 폴더 구조

```
app/                      Expo Router 화면 + 서버 API 라우트
  _layout.tsx             루트 Stack, 알림 핸들러, 전역 CSS
  index.tsx               /map 으로 이동
  (tabs)/                 하단 탭: map · planner · shop · album
  store/[id].tsx          식당 내부: 메뉴 추천 → 주문 → 식사 → 일기
  api/                    서버 전용 (+api.ts). 비밀 키는 여기서만 사용
    menu+api.ts           Claude: 리뷰 기반 추천 메뉴 3개
    order+api.ts          Claude: 주문 대화
    diary+api.ts          Claude: 맛 평가 일기 JSON
    payments/verify+api.ts 포트원 결제 단건 조회 → 금액·상태 검증
components/
  avatar/                 Avatar2D(SVG 캐릭터), AvatarStage(배경+아바타+말풍선), SpeechBubble
  scenes/MockBackdrop.tsx API 키가 없을 때 쓰는 SVG 배경 (거리·식당 내부)
  camera/                 FilmCameraModal(촬영), FilmFrame(필터+날짜 스탬프), FilmButton
  map/TravelMap*.tsx      react-native-maps (웹은 대체 화면)
  payment/PaymentSheet*.tsx 포트원 결제창 (네이티브/웹) + Mock 결제창
  ui/                     공용 UI
services/                 places · ai · notification · payment · media · api(서버 주소)
store/useTravelStore.ts   Zustand 전역 상태 (영구 저장)
constants/                products(상품·가격 = 서버 검증 기준), theme
lib/                      mockData(장소), mockAi(메뉴·대화·일기), date
server/                   API 라우트 공용 코드 (claude.ts, portone.ts)
```

## 규칙

- **Mock 폴백이 기본 동작이다.** 키가 없거나 네트워크·API가 실패해도 모든 흐름(검색, 주문, 결제, 촬영, 저장)이 끝까지 진행돼야 한다.
  - Places/Street View 키 없음 → `lib/mockData.ts` 실제 식당 데이터 + `MockBackdrop` SVG 배경
  - Claude 키 없음 또는 실패 → `lib/mockAi.ts` (서버와 클라이언트 모두 같은 함수)
  - 포트원 설정 없음 → Mock 결제창, 서버 검증도 `mock_` 결제만 허용
- 비밀 키(`ANTHROPIC_API_KEY`, `PORTONE_API_SECRET`)는 `EXPO_PUBLIC_` 없이 서버 라우트에서만 읽는다. 앱 코드에서 import 금지.
- 상품 가격은 `constants/products.ts` 한 곳에서 정하고, 서버 검증은 그 값과 포트원 실결제 금액을 비교한다. 클라이언트가 보낸 금액은 믿지 않는다.
- 필름 컷은 카메라 보유 + 잔여 컷 1장 이상일 때만 소모한다 (`useTravelStore.consumeFilmShot`).
- 스타일은 NativeWind `className`을 우선, 애니메이션 값은 Reanimated `style`.
- Expo API는 SDK마다 바뀐다. 새 API를 쓰기 전 `node_modules/<패키지>/build/*.d.ts`로 확인한다.
  - expo-media-library: `Asset.create(uri)` (옛 `saveToLibraryAsync`는 런타임 에러)
  - expo-notifications: `trigger: { type: SchedulableTriggerInputTypes.DATE, date }`, 핸들러는 `shouldShowBanner/shouldShowList`
  - 포트원: `currency: 'KRW'`, `payMethod: 'CARD' | 'EASY_PAY'`

## 명령

```bash
npm install
cp .env.example .env      # 키 입력 (선택)
npx expo start            # Expo Go / 개발 빌드
npx expo start --web      # 웹으로 빠른 확인
npx tsc --noEmit          # 타입 검사
npx expo export -p web    # 웹 번들 + API 라우트 빌드 확인
```

실결제(포트원 SDK 웹뷰)와 Google 지도(Android)는 개발 빌드에서 확인: `npx expo run:android` 또는 `eas build --profile development`.
