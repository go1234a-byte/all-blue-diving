import { Capacitor } from "@capacitor/core";

// 광고·방문 분석(구글 애널리틱스 GA4 + 메타 픽셀).
// - ID 환경변수가 없으면 아무것도 하지 않는다(ID 받기 전에 미리 배포해도 안전).
// - 네이티브 앱(Capacitor) 안에서는 끈다: iOS 는 추적 허용(ATT) 팝업 없이 픽셀을 쓰면 심사 거절 위험.
// - 이벤트는 "성공이 확인된 순간"에만 부른다(버튼 클릭 아님).
// ponytail: 개인정보(이메일·전화) 매칭은 안 보냄 — 광고 성과가 덜 잡히면 그때 고급 매칭 추가.

const GA4_ID = import.meta.env.VITE_GA4_ID as string | undefined;
const META_PIXEL_ID = import.meta.env.VITE_META_PIXEL_ID as string | undefined;

type Fn = (...args: unknown[]) => void;
type W = Window & { dataLayer?: unknown[]; gtag?: Fn; fbq?: Fn & { queue?: unknown[]; loaded?: boolean; version?: string; callMethod?: Fn; push?: Fn } };
const w = () => window as W;

const enabled = () => typeof window !== "undefined" && !Capacitor.isNativePlatform();

function loadScript(src: string) {
  const s = document.createElement("script");
  s.async = true;
  s.src = src;
  document.head.appendChild(s);
}

let started = false;

export function initTracking() {
  if (!enabled() || started) return;
  started = true;
  if (GA4_ID) {
    w().dataLayer = w().dataLayer || [];
    // eslint-disable-next-line prefer-rest-params
    w().gtag = function () { w().dataLayer!.push(arguments); };
    w().gtag!("js", new Date());
    w().gtag!("config", GA4_ID); // 화면 이동(page_view)은 GA4 향상된 측정이 알아서 센다
    loadScript(`https://www.googletagmanager.com/gtag/js?id=${GA4_ID}`);
  }
  if (META_PIXEL_ID) {
    // 메타 공식 기본 코드와 같은 대기열 방식
    const fbq: W["fbq"] = function (...args: unknown[]) {
      if (fbq!.callMethod) fbq!.callMethod(...args);
      else fbq!.queue!.push(args);
    } as W["fbq"];
    fbq!.push = fbq!;
    fbq!.loaded = true;
    fbq!.version = "2.0";
    fbq!.queue = [];
    w().fbq = fbq;
    loadScript("https://connect.facebook.net/en_US/fbevents.js");
    fbq!("init", META_PIXEL_ID);
    fbq!("track", "PageView");
  }
}

/** 화면 이동(한 페이지 앱이라 메타는 직접 알려야 함). */
export function trackPageView() {
  if (enabled() && META_PIXEL_ID) w().fbq?.("track", "PageView");
}

const EVENTS = {
  // 우리 이름: [GA4 이름, 메타 표준 이름 또는 null(맞춤 이벤트)]
  sign_up: ["sign_up", "CompleteRegistration"],
  view_tour: ["view_item", "ViewContent"],
  waitlist_join: ["waitlist_join", "Lead"],
  push_enable: ["push_enable", null],
  tour_alert_join: ["tour_alert_join", "Lead"],
} as const;

export function track(name: keyof typeof EVENTS, params: Record<string, unknown> = {}) {
  if (!enabled()) return;
  const [ga, meta] = EVENTS[name];
  if (GA4_ID) w().gtag?.("event", ga, params);
  if (META_PIXEL_ID) {
    if (meta) w().fbq?.("track", meta, params);
    else w().fbq?.("trackCustom", name, params);
  }
}

/** 가입 완료: 계정이 막 만들어진 뒤 첫 로그인일 때 한 번만(이메일·소셜 가입 모두). */
export function trackSignUpOnce(user: { id: string; created_at?: string; confirmed_at?: string; last_sign_in_at?: string }) {
  const start = Date.parse(user.confirmed_at ?? user.created_at ?? "");
  const lastIn = Date.parse(user.last_sign_in_at ?? "");
  // 첫 로그인 = 마지막 로그인 시각이 가입(이메일 인증) 시각과 10분 안. 이메일·소셜 가입 모두 해당.
  if (Number.isNaN(start) || Number.isNaN(lastIn) || lastIn - start > 10 * 60 * 1000) return;
  const key = `allblue-signup-tracked-${user.id}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, "1");
  } catch {
    return;
  }
  track("sign_up", { method: "supabase" });
}
