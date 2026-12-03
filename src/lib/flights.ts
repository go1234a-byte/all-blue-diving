/**
 * 강사 항공편 — 붙여넣기 읽기, 시간대 변환, 같은 항공편 검색 링크, 공항 픽업 시각.
 * 검색 링크는 DB에 저장하지 않고 매번 만든다(외부 사이트 형식이 바뀌면 아래 템플릿 한 줄만 고친다).
 */

export type FlightDirection = "OUTBOUND" | "INBOUND";
export type FlightStatus = "SCHEDULED" | "CHANGED" | "CANCELLED";

export interface TourFlight {
  id: string;
  tour_id: string;
  instructor_id: string | null;
  direction: FlightDirection;
  airline_code: string;
  airline_name: string | null;
  flight_no: string;
  dep_airport: string;
  arr_airport: string;
  dep_at: string;
  dep_tz: string;
  arr_at: string;
  arr_tz: string;
  terminal_dep: string | null;
  terminal_arr: string | null;
  pickup_buffer_min: number;
  status: FlightStatus;
  changed_at: string | null;
  last_verified_at: string | null;
  note: string | null;
}

/** 필리핀·동남아·일본·한국이면 이 정도로 충분하다(설계서 3.10: 30~40개). */
export const AIRPORTS: Record<string, { ko: string; tz: string }> = {
  ICN: { ko: "인천", tz: "Asia/Seoul" }, GMP: { ko: "김포", tz: "Asia/Seoul" }, PUS: { ko: "김해", tz: "Asia/Seoul" },
  CJU: { ko: "제주", tz: "Asia/Seoul" }, TAE: { ko: "대구", tz: "Asia/Seoul" }, CJJ: { ko: "청주", tz: "Asia/Seoul" },
  MWX: { ko: "무안", tz: "Asia/Seoul" },
  CEB: { ko: "세부", tz: "Asia/Manila" }, MNL: { ko: "마닐라", tz: "Asia/Manila" }, TAG: { ko: "보홀", tz: "Asia/Manila" },
  KLO: { ko: "칼리보", tz: "Asia/Manila" }, MPH: { ko: "보라카이", tz: "Asia/Manila" }, USU: { ko: "코론", tz: "Asia/Manila" },
  PPS: { ko: "푸에르토프린세사", tz: "Asia/Manila" }, DGT: { ko: "두마게티", tz: "Asia/Manila" }, CRK: { ko: "클락", tz: "Asia/Manila" },
  DPS: { ko: "발리", tz: "Asia/Makassar" }, LBJ: { ko: "라부안바조", tz: "Asia/Makassar" }, MDC: { ko: "마나도", tz: "Asia/Makassar" },
  SOQ: { ko: "소롱", tz: "Asia/Jayapura" }, CGK: { ko: "자카르타", tz: "Asia/Jakarta" },
  BKK: { ko: "방콕", tz: "Asia/Bangkok" }, HKT: { ko: "푸껫", tz: "Asia/Bangkok" }, USM: { ko: "코사무이", tz: "Asia/Bangkok" },
  KUL: { ko: "쿠알라룸푸르", tz: "Asia/Kuala_Lumpur" }, TWU: { ko: "타와우", tz: "Asia/Kuala_Lumpur" }, BKI: { ko: "코타키나발루", tz: "Asia/Kuala_Lumpur" },
  SIN: { ko: "싱가포르", tz: "Asia/Singapore" }, SGN: { ko: "호찌민", tz: "Asia/Ho_Chi_Minh" }, VCS: { ko: "꼰다오", tz: "Asia/Ho_Chi_Minh" },
  CXR: { ko: "나트랑", tz: "Asia/Ho_Chi_Minh" }, ROR: { ko: "팔라우", tz: "Pacific/Palau" }, MLE: { ko: "몰디브", tz: "Indian/Maldives" },
  OKA: { ko: "오키나와", tz: "Asia/Tokyo" }, ISG: { ko: "이시가키", tz: "Asia/Tokyo" }, NRT: { ko: "나리타", tz: "Asia/Tokyo" },
  HND: { ko: "하네다", tz: "Asia/Tokyo" }, KIX: { ko: "간사이", tz: "Asia/Tokyo" }, FUK: { ko: "후쿠오카", tz: "Asia/Tokyo" },
  TPE: { ko: "타이베이", tz: "Asia/Taipei" }, KHH: { ko: "가오슝", tz: "Asia/Taipei" }, GUM: { ko: "괌", tz: "Pacific/Guam" },
};

export const AIRLINES: Record<string, { ko: string; home: string }> = {
  KE: { ko: "대한항공", home: "https://www.koreanair.com" }, OZ: { ko: "아시아나항공", home: "https://flyasiana.com" },
  "7C": { ko: "제주항공", home: "https://www.jejuair.net" }, LJ: { ko: "진에어", home: "https://www.jinair.com" },
  TW: { ko: "티웨이항공", home: "https://www.twayair.com" }, BX: { ko: "에어부산", home: "https://www.airbusan.com" },
  ZE: { ko: "이스타항공", home: "https://www.eastarjet.com" }, RS: { ko: "에어서울", home: "https://flyairseoul.com" },
  "5J": { ko: "세부퍼시픽", home: "https://www.cebupacificair.com" }, PR: { ko: "필리핀항공", home: "https://www.philippineairlines.com" },
  Z2: { ko: "필리핀에어아시아", home: "https://www.airasia.com" }, AK: { ko: "에어아시아", home: "https://www.airasia.com" },
  D7: { ko: "에어아시아X", home: "https://www.airasia.com" }, GA: { ko: "가루다인도네시아", home: "https://www.garuda-indonesia.com" },
  TG: { ko: "타이항공", home: "https://www.thaiairways.com" }, VJ: { ko: "비엣젯", home: "https://www.vietjetair.com" },
  VN: { ko: "베트남항공", home: "https://www.vietnamairlines.com" }, NH: { ko: "전일본공수", home: "https://www.ana.co.jp" },
  JL: { ko: "일본항공", home: "https://www.jal.co.jp" }, MH: { ko: "말레이시아항공", home: "https://www.malaysiaairlines.com" },
};

const KO_TO_IATA: [string, string][] = Object.entries(AIRPORTS)
  .map(([code, a]) => [a.ko, code] as [string, string])
  .sort((a, b) => b[0].length - a[0].length);

// ── 시간대 ─────────────────────────────────────────────

/** 그 시간대에서 본 시각의 UTC 오프셋(분) */
function tzOffsetMin(utcMs: number, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(utcMs));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return (Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute")) - utcMs) / 60000;
}

/** "2027-01-15" + "20:35" (현지 시간대) → ISO UTC */
export function localToIso(date: string, time: string, tz: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const [hh, mm] = time.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const off = tzOffsetMin(guess - tzOffsetMin(guess, tz) * 60000, tz);
  return new Date(guess - off * 60000).toISOString();
}

/** ISO → 그 시간대의 { date: "2027-01-15", time: "20:35" } */
export function isoToLocal(iso: string, tz: string): { date: string; time: string } {
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  }).formatToParts(new Date(iso));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return { date: `${g("year")}-${g("month")}-${g("day")}`, time: `${g("hour")}:${g("minute")}` };
}

const WD = ["일", "월", "화", "수", "목", "금", "토"];
/** "1/15(금) 20:35" — 공항 현지 시각 */
export function formatLocal(iso: string, tz: string): string {
  const { date, time } = isoToLocal(iso, tz);
  const [y, m, d] = date.split("-").map(Number);
  const wd = WD[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${m}/${d}(${wd}) ${time}`;
}

/** 도착일이 출발일(각자 현지 기준)보다 며칠 뒤인지 — "+1" 표시용 */
export function dayShift(f: Pick<TourFlight, "dep_at" | "dep_tz" | "arr_at" | "arr_tz">): number {
  const a = isoToLocal(f.dep_at, f.dep_tz).date, b = isoToLocal(f.arr_at, f.arr_tz).date;
  return Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
}

// ── 파생 값 ─────────────────────────────────────────────

/** 공항 픽업 = 가는 편(현지 도착) 도착 + 버퍼(기본 60분) */
export function pickupAt(flights: TourFlight[]): { iso: string; tz: string; airport: string } | null {
  const out = flights.find((f) => f.direction === "OUTBOUND" && f.status !== "CANCELLED");
  if (!out) return null;
  return { iso: new Date(Date.parse(out.arr_at) + out.pickup_buffer_min * 60000).toISOString(), tz: out.arr_tz, airport: out.arr_airport };
}

export function searchQuery(f: TourFlight): string {
  const { date, time } = isoToLocal(f.dep_at, f.dep_tz);
  return `${f.flight_no} · ${f.dep_airport}→${f.arr_airport} · ${date} ${time}`;
}

/** 검색 사다리: 1순위 구글 항공권, 2순위 스카이스캐너, 3순위 항공사 홈(항상 동작) */
export function searchLinks(f: TourFlight): { label: string; url: string }[] {
  const { date } = isoToLocal(f.dep_at, f.dep_tz);
  const ymd = date.slice(2).replace(/-/g, "");
  const links = [
    { label: "구글 항공권", url: `https://www.google.com/travel/flights?hl=ko&q=${encodeURIComponent(`Flights from ${f.dep_airport} to ${f.arr_airport} on ${date} ${f.flight_no}`)}` },
    { label: "스카이스캐너", url: `https://www.skyscanner.co.kr/transport/flights/${f.dep_airport.toLowerCase()}/${f.arr_airport.toLowerCase()}/${ymd}/` },
  ];
  const home = AIRLINES[f.airline_code]?.home;
  if (home) links.push({ label: `${AIRLINES[f.airline_code].ko} 홈`, url: home });
  return links;
}

/** 출발 30일 이내인데 14일 넘게 확인 안 함 */
export function isStale(f: TourFlight): boolean {
  const days = (Date.parse(f.dep_at) - Date.now()) / 86400000;
  if (days > 30 || days < 0) return false;
  if (!f.last_verified_at) return true;
  return Date.now() - Date.parse(f.last_verified_at) > 14 * 86400000;
}

// ── 붙여넣기 읽기 ─────────────────────────────────────────

export interface FlightDraft {
  flight_no: string;
  airline_code: string;
  dep_airport: string;
  arr_airport: string;
  dep_date: string;
  dep_time: string;
  arr_date: string;
  arr_time: string;
  terminal_dep: string;
  terminal_arr: string;
  /** 확신 없이 채운 칸(회색 표시) */
  unsure: string[];
}

const pad = (n: number) => String(n).padStart(2, "0");

function to24(h: number, min: number, ap?: string): string {
  let hh = h;
  if (ap) {
    const pm = /p/i.test(ap) || ap === "오후";
    if (pm && hh < 12) hh += 12;
    if (!pm && hh === 12) hh = 0;
  }
  return `${pad(hh)}:${pad(min)}`;
}

/**
 * 항공사 메일·예약 앱 문구·단톡방 문구에서 편명/공항/날짜/시각을 뽑는다. 정규식 몇 개면 충분하다(설계서 3.10).
 * 하나의 텍스트에 편이 두 개(가는 편·오는 편) 있으면 둘 다 돌려준다. 실패해도 빈 배열 — 원문은 화면에 그대로 남긴다.
 */
export function parseFlights(raw: string, defaultYear: number): FlightDraft[] {
  const text = raw.replace(/ /g, " ");
  const flightRe = /\b([A-Z0-9]{2})\s?(\d{2,4})\b/g;
  const hits: { idx: number; code: string; no: string }[] = [];
  for (const m of text.matchAll(flightRe)) {
    if (!/[A-Z]/.test(m[1])) continue; // "20" "15" 같은 숫자 조각은 편명이 아니다
    if (!AIRLINES[m[1]] && !/^[A-Z]{2}$/.test(m[1])) continue;
    hits.push({ idx: m.index ?? 0, code: m[1], no: m[2] });
  }
  const seen = new Set<string>();
  const uniq = hits.filter((h) => !seen.has(h.code + h.no) && seen.add(h.code + h.no));
  return uniq.map((h, k) => {
    const chunk = text.slice(h.idx, uniq[k + 1]?.idx ?? text.length);
    const unsure: string[] = [];
    // 공항: IATA 3글자(편명 제외) → 없으면 한글 이름
    const codes: string[] = [];
    for (const m of chunk.matchAll(/\b([A-Z]{3})\b/g)) if (AIRPORTS[m[1]] && !codes.includes(m[1])) codes.push(m[1]);
    if (codes.length < 2) {
      const found: { i: number; c: string }[] = [];
      for (const [ko, c] of KO_TO_IATA) {
        const i = chunk.indexOf(ko);
        if (i >= 0 && !found.some((f) => f.c === c)) found.push({ i, c });
      }
      found.sort((a, b) => a.i - b.i).forEach((f) => !codes.includes(f.c) && codes.push(f.c));
      if (codes.length) unsure.push("dep_airport", "arr_airport");
    }
    // 날짜
    const dates: string[] = [];
    for (const m of chunk.matchAll(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})|(\d{1,2})\s*월\s*(\d{1,2})\s*일|\b(\d{1,2})\/(\d{1,2})\b/g)) {
      if (m[1]) dates.push(`${m[1]}-${pad(+m[2])}-${pad(+m[3])}`);
      else if (m[4]) dates.push(`${defaultYear}-${pad(+m[4])}-${pad(+m[5])}`);
      else if (m[6]) dates.push(`${defaultYear}-${pad(+m[6])}-${pad(+m[7])}`);
    }
    // 시각
    const times: string[] = [];
    for (const m of chunk.matchAll(/(오전|오후)?\s*(\d{1,2}):(\d{2})\s*(AM|PM|am|pm)?/g)) times.push(to24(+m[2], +m[3], m[4] ?? m[1]));
    const depDate = dates[0] ?? "";
    let arrDate = dates[1] ?? depDate;
    if (!dates[1] && depDate && /\+1|다음\s?날|익일/.test(chunk)) {
      const d = new Date(Date.parse(depDate) + 86400000);
      arrDate = d.toISOString().slice(0, 10);
    }
    if (!dates[0]) unsure.push("dep_date");
    if (!dates[1]) unsure.push("arr_date");
    const terms = [...chunk.matchAll(/(?:T|터미널\s*)(\d)\b/g)].map((m) => `T${m[1]}`);
    return {
      flight_no: `${h.code}${h.no}`, airline_code: h.code,
      dep_airport: codes[0] ?? "", arr_airport: codes[1] ?? "",
      dep_date: depDate, dep_time: times[0] ?? "", arr_date: arrDate, arr_time: times[1] ?? "",
      terminal_dep: terms[0] ?? "", terminal_arr: terms[1] ?? "", unsure,
    };
  });
}
