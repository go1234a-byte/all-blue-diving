/**
 * 새 기능(취소 자리 알림 · 시즌 캘린더 · 강사 항공편)의 서버 호출 모음.
 * 새 표·함수는 자동 생성 타입(types.ts)에 아직 없어서, 여기서만 느슨한 타입으로 부르고 결과 모양을 직접 정한다.
 */
import { supabase } from "@/integrations/supabase/client";
import type { TourFlight } from "@/lib/flights";

type Result<T> = { data: T | null; error: { message: string } | null };
const db = supabase as unknown as {
  rpc: <T>(fn: string, args?: Record<string, unknown>) => Promise<Result<T>>;
  from: (table: string) => {
    select: (cols: string) => {
      eq: (col: string, v: unknown) => { order: (c: string, o?: { ascending: boolean }) => Promise<Result<unknown[]>> };
      order: (c: string, o?: { ascending: boolean }) => Promise<Result<unknown[]>>;
    };
    upsert: (row: Record<string, unknown>, o?: { onConflict: string }) => Promise<Result<unknown>>;
    insert: (row: Record<string, unknown>) => Promise<Result<unknown>>;
    update: (row: Record<string, unknown>) => { eq: (col: string, v: unknown) => Promise<Result<unknown>> };
    delete: () => { eq: (col: string, v: unknown) => Promise<Result<unknown>> };
  };
};

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await db.rpc<T>(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

// ── 취소 자리 알림 ─────────────────────────────────────────
export type WaitlistStatus = "waiting" | "notified" | "converted" | "expired" | "cancelled" | "closed";
export const WAITLIST_STATUS_LABEL: Record<WaitlistStatus, string> = {
  waiting: "대기 중", notified: "자리 났어요 · 확정 대기", converted: "예약 완료", expired: "시간 초과", cancelled: "대기 취소", closed: "대기 종료",
};

export interface TourWaitState { waiting_count: number; my_id: string | null; my_status: WaitlistStatus | null; my_position: number | null; my_expires_at: string | null }
export interface MyWaitlist { id: string; tour_id: string; tour_title: string; start_date: string; base_price: number; status: WaitlistStatus; position: number | null; expires_at: string | null; notify_count: number; joined_at: string }

export const waitlistApi = {
  tourState: async (tourId: string) => (await call<TourWaitState[]>("waitlist_tour_state", { p_tour: tourId }))?.[0] ?? null,
  join: async (tourId: string, channel: "push" | "email", source: "tour_detail" | "season_calendar") =>
    (await call<{ id: string; position: number; status: WaitlistStatus }[]>("waitlist_join", { p_tour: tourId, p_channel: channel, p_phone: null, p_source: source }))[0],
  cancel: (id: string) => call<null>("waitlist_cancel", { p_id: id }),
  mine: async () => (await call<MyWaitlist[]>("my_waitlists")) ?? [],
  claim: async (id: string) => (await call<{ result: "ok" | "full" | "expired"; hold_id: string | null; expires_at: string | null; tour_id: string }[]>("waitlist_claim", { p_id: id }))[0],
  freeSeats: (tourId: string) => call<number>("tour_free_seats", { p_tour: tourId, p_exclude_user: null }),
  // 관리자
  summary: async () => (await call<{ tour_id: string; title: string; start_date: string; free_seats: number; waiting: number; notified: number; converted: number; total: number; failed_notifications: number }[]>("admin_waitlist_summary")) ?? [],
  rows: async (tourId: string) => (await call<{ id: string; user_id: string; name: string | null; status: WaitlistStatus; position: number | null; joined_at: string; notify_count: number; notified_at: string | null; expires_at: string | null; last_result: string | null; last_error: string | null }[]>("admin_waitlist_rows", { p_tour: tourId })) ?? [],
  adminNotify: (id: string) => call<null>("admin_waitlist_notify", { p_id: id }),
  adminClose: (id: string) => call<null>("admin_waitlist_close", { p_id: id }),
  adminRelease: (tourId: string, seats: number) => call<null>("admin_release_seats", { p_tour: tourId, p_seats: seats }),
};

// ── 시즌 캘린더 ─────────────────────────────────────────
export interface Destination { id: string; slug: string; country_code: string; country_ko: string; region: string | null; name_ko: string; name_en: string | null; product_type: "DAYBOAT" | "LIVEABOARD" | "RESORT"; match_keywords: string[]; is_active: boolean; sort_order: number }
export interface SeasonRow { id?: string; destination_id: string; month: number; dive_quality: number | null; water_temp_min: number | null; water_temp_max: number | null; visibility_min: number | null; visibility_max: number | null; best_for: string | null; headline: string | null; caution: string | null; note?: string | null; confidence: "OFFICIAL" | "OPERATOR" | "ROUGH"; data_source: string | null; verified_at: string | null }

export const CONFIDENCE_LABEL: Record<SeasonRow["confidence"], string> = { OFFICIAL: "수온 공식 관측", OPERATOR: "직접 다녀옴", ROUGH: "대략" };
export const PURPOSES: { key: string; label: string }[] = [
  { key: "scuba", label: "스쿠버" }, { key: "freedive", label: "프리다이빙" }, { key: "snorkel", label: "스노클" }, { key: "beginner", label: "초보" },
  { key: "big", label: "대형어" }, { key: "macro", label: "마크로" },
];

/** 검증 1년 경과 = 낡음 표시(노란 점). 2년 경과 칸은 서버가 아예 내려주지 않는다. */
export const isSeasonStale = (r: Pick<SeasonRow, "verified_at">) => !r.verified_at || Date.now() - Date.parse(r.verified_at) > 365 * 86400000;

export const seasonApi = {
  destinations: async () => ((await db.from("destinations").select("*").order("sort_order")).data ?? []) as Destination[],
  rows: async () => ((await db.from("season_calendar").select("*").order("month")).data ?? []) as SeasonRow[],
  save: (destinationId: string, rows: Partial<SeasonRow>[]) => call<null>("admin_season_save", { p_destination: destinationId, p_rows: rows }),
  verify: (destinationId: string) => call<null>("admin_season_verify", { p_destination: destinationId }),
  upsertDestination: async (d: Partial<Destination>) => {
    const { error } = await db.from("destinations").upsert(d as Record<string, unknown>, { onConflict: "slug" });
    if (error) throw new Error(error.message);
  },
};

/** 투어 제목·나라·포인트 글에 목적지 키워드가 들어 있으면 그 목적지로 본다(앞 순서 우선). */
export function matchDestination<D extends Pick<Destination, "match_keywords" | "name_ko">>(dests: D[], text: string): D | null {
  const t = text.toLowerCase();
  return dests.find((d) => [d.name_ko, ...d.match_keywords].some((k) => k && t.includes(k.toLowerCase()))) ?? null;
}

/** 새 투어 알림: 목적지 구독(본인 것만 보임). 투어가 모집을 시작하면 DB 트리거가 알림을 넣는다. */
export const destAlertApi = {
  has: async (destId: string) => ((await db.from("destination_alerts").select("destination_id").eq("destination_id", destId).order("created_at")).data ?? []).length > 0,
  add: async (destId: string) => {
    const { error } = await db.from("destination_alerts").insert({ destination_id: destId });
    if (error && !/duplicate/i.test(error.message)) throw new Error(error.message);
  },
  remove: async (destId: string) => {
    const { error } = await db.from("destination_alerts").delete().eq("destination_id", destId);
    if (error) throw new Error(error.message);
  },
};

/** 시즌 표는 작고 자주 바뀌지 않으니 한 번만 받아 둔다. */
let seasonCache: Promise<{ dests: Destination[]; rows: SeasonRow[] }> | null = null;
export const loadSeason = (fresh = false) => {
  if (!seasonCache || fresh) seasonCache = Promise.all([seasonApi.destinations(), seasonApi.rows()]).then(([dests, rows]) => ({ dests: dests.filter((d) => d.is_active), rows }));
  return seasonCache.catch((e) => { seasonCache = null; throw e; });
};

export const QUALITY_LABEL = ["", "비추천", "아쉬움", "괜찮음", "좋음", "최고"];

// ── 강사 항공편 ─────────────────────────────────────────
export const flightApi = {
  forTour: async (tourId: string) => ((await db.from("tour_flights").select("*").eq("tour_id", tourId).order("direction", { ascending: false })).data ?? []) as TourFlight[],
  save: async (row: Partial<TourFlight> & { tour_id: string; direction: string }) => {
    const { id, ...rest } = row;
    const { error } = id ? await db.from("tour_flights").update(rest).eq("id", id) : await db.from("tour_flights").insert(rest);
    if (error) throw new Error(error.message);
  },
  remove: async (id: string) => {
    const { error } = await db.from("tour_flights").delete().eq("id", id);
    if (error) throw new Error(error.message);
  },
  missing: async () => (await call<{ tour_id: string; title: string; start_date: string; instructor_id: string }[]>("admin_flights_missing")) ?? [],
};
