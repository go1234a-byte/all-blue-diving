# 광고·분석 추적 켜는 법 (GA4 + 메타 픽셀)

코드는 이미 들어가 있고, 아래 두 ID를 Vercel 환경변수에 넣고 다시 배포하면 켜진다. 없으면 아무것도 안 한다.
웹에서만 켜지고 iOS·안드로이드 앱 안에서는 꺼진다(iOS 추적 허용 팝업 없이 쓰면 심사 거절 위험).

| 환경변수 | 어디서 받나 |
|---|---|
| `VITE_GA4_ID` | analytics.google.com → 관리 → 속성 만들기 → 데이터 스트림(웹, allbluedive.com) → 측정 ID `G-…` |
| `VITE_META_PIXEL_ID` | business.facebook.com → 이벤트 관리자 → 데이터 소스 연결 → 웹 → 픽셀 ID(숫자) |

## 보내는 이벤트 (성공이 확인된 순간에만)
| 순간 | GA4 | 메타 | 코드 위치 |
|---|---|---|---|
| 화면 이동 | page_view(자동) | PageView | src/App.tsx |
| 가입 완료(이메일·소셜, 첫 로그인 1회) | sign_up | CompleteRegistration | src/contexts/RoleContext.tsx |
| 투어 상세 보기 | view_item | ViewContent | src/pages/TourDetail.tsx |
| 취소 자리 대기 등록 성공 | waitlist_join | Lead | src/components/waitlist/WaitlistButton.tsx |
| 푸시 알림 켜기 성공 | push_enable | push_enable(맞춤) | src/components/mypage/PushNotificationToggle.tsx |
| 결제 완료 | (아직 없음 — 토스 실결제 전환 뒤 추가) | | |

## 켠 뒤 5분 확인
1. GA4 → 관리 → DebugView, 메타 → 이벤트 관리자 → 테스트 이벤트를 연다.
2. allbluedive.com 에서 투어 하나를 연다 → view_item / ViewContent 가 1번 보이면 정상.
3. 새 계정으로 가입(테스트용 이메일) → sign_up / CompleteRegistration 1번.

## 켜기 전에 할 일: 개인정보처리방침 개정 (7일 전 공지 필요 — 방침 제12조)
"2. 서비스 이용 중 자동으로 수집되는 정보"에 추가할 문안 초안:

> 4. **행태정보(웹 이용 기록)** — 웹사이트 방문·조회한 투어·가입 등 이용 기록, 쿠키, 광고 식별자:
> 서비스 이용 통계 분석 및 맞춤형 광고 제공. 수집 도구: Google Analytics(Google LLC, 미국),
> Meta 픽셀(Meta Platforms, Inc., 미국). 보유기간: 수집일로부터 최대 2년(각 도구 설정 기준).
> 이용자는 브라우저 쿠키 설정 또는 Google 광고 설정(adssettings.google.com)·Meta 광고 기본 설정에서
> 맞춤형 광고를 거부할 수 있습니다. 모바일 앱에서는 수집하지 않습니다.

"6. 개인정보 처리 위탁" 또는 국외 이전 항목에 Google LLC·Meta Platforms, Inc.(미국)도 추가.
문안은 초안 — 법률 검토 권장.
