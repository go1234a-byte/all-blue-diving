import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { Bell, BellOff } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { BottomNav } from "@/components/layout/BottomNav";
import { BusinessFooter } from "@/components/layout/BusinessFooter";
import { Button } from "@/components/ui/button";
import { WaitlistButton } from "@/components/waitlist/WaitlistButton";
import { useAppData } from "@/contexts/AppDataContext";
import { useToast } from "@/hooks/use-toast";
import { track } from "@/lib/track";
import { useRole } from "@/contexts/RoleContext";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useSampleLock } from "@/hooks/useSampleLock";
import { formatDateRangeKR } from "@/lib/dates";
import { formatKRW } from "@/lib/pricing";
import { isTourBookable } from "@/lib/tourBooking";
import { cn } from "@/lib/utils";
import {
  CONFIDENCE_LABEL, PURPOSES, destAlertApi, QUALITY_LABEL, isSeasonStale, loadSeason, matchDestination,
  type Destination, type SeasonRow,
} from "@/lib/featureApi";

const ZONES = ["한국", "일본", "필리핀", "동남아", "대양주", "인도양", "홍해·중동", "아프리카", "유럽", "아메리카", "민물·아이스"];
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);
// 1(비추천)~5(최고). 빈 칸은 점선 — "자료 없음"을 "나쁨"으로 읽히지 않게 한다.
const CELL = ["", "bg-muted text-muted-foreground", "bg-primary/15", "bg-primary/35", "bg-primary/60 text-primary-foreground", "bg-primary text-primary-foreground"];

function useSeason() {
  const [data, setData] = useState<{ dests: Destination[]; rows: SeasonRow[] } | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => { loadSeason().then(setData).catch(() => setError(true)); }, []);
  return { data, error };
}

/** 목적지·월에 맞는 앞으로의 투어 */
function useMatchingTours(dest: Destination | null, month: number | null) {
  const { tours, getConfirmedParticipantCount } = useAppData();
  const isSample = useSampleLock();
  return useMemo(() => {
    if (!dest) return [];
    const today = new Date().toISOString().slice(0, 10);
    return tours
      .filter((t) => isTourBookable(t) && !isSample(t.title) && t.startDate >= today)
      .filter((t) => (month == null || Number(t.startDate.slice(5, 7)) === month) && matchDestination([dest], `${t.title} ${t.country} ${t.site}`))
      .sort((a, b) => a.startDate.localeCompare(b.startDate))
      .map((t) => ({ t, full: getConfirmedParticipantCount(t.id) >= t.maxParticipants }));
  }, [tours, dest, month, getConfirmedParticipantCount, isSample]);
}

function TourRows({ dest, month }: { dest: Destination; month: number | null }) {
  const list = useMatchingTours(dest, month);
  const { isLoggedIn } = useRole();
  const navigate = useNavigate();
  if (list.length === 0) return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground">{month ? `${month}월` : "앞으로"} 출발하는 {dest.name_ko} 투어가 아직 없어요.</p>
      <DestAlertButton dest={dest} />
    </div>
  );
  return (
    <div className="space-y-2">
      {list.map(({ t, full }) => (
        <div key={t.id} className="flex items-center gap-3 rounded-lg border border-border bg-card p-3">
          <Link to={`/tour/${t.id}`} className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{t.title}</p>
            <p className="text-xs text-muted-foreground">{formatDateRangeKR(t.startDate, t.endDate)} · {formatKRW(t.basePrice)}~</p>
          </Link>
          {full
            ? <div className="w-40 shrink-0"><WaitlistButton tourId={t.id} isLoggedIn={isLoggedIn} source="season_calendar" className="h-9 w-full px-2 text-xs" /></div>
            : <Button size="sm" variant="cta" onClick={() => navigate(`/tour/${t.id}`)}>예약하기</Button>}
        </div>
      ))}
    </div>
  );
}

/** 투어가 없는 목적지에서 "새 투어 나오면 알림" 켜고 끄기. */
function DestAlertButton({ dest }: { dest: Destination }) {
  const { isLoggedIn } = useRole();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { toast } = useToast();
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (isLoggedIn) destAlertApi.has(dest.id).then(setOn).catch(() => setOn(false));
  }, [isLoggedIn, dest.id]);

  const click = async () => {
    if (!isLoggedIn) return navigate("/auth", { state: { returnTo: pathname, reason: "tour_alert" } });
    setBusy(true);
    try {
      if (on) {
        await destAlertApi.remove(dest.id);
        setOn(false);
      } else {
        await destAlertApi.add(dest.id);
        setOn(true);
        track("tour_alert_join", { destination: dest.slug });
        toast({ title: `${dest.name_ko} 새 투어가 열리면 알려드릴게요`, description: "앱 알림과 이메일로 보내드려요." });
      }
    } catch (e) {
      toast({ title: "알림 설정을 못 했어요", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button size="sm" variant={on ? "outline" : "cta"} disabled={busy || (isLoggedIn && on == null)} onClick={click}>
      {on ? <BellOff className="mr-1.5 h-4 w-4" /> : <Bell className="mr-1.5 h-4 w-4" />}
      {on ? "알림 끄기" : "새 투어 알림 받기"}
    </Button>
  );
}

function MonthCard({ dest, row, month }: { dest: Destination; row: SeasonRow | undefined; month: number }) {
  const range = (a: number | null, b: number | null, u: string) => (a == null && b == null ? null : a === b || b == null ? `${a}${u}` : a == null ? `${b}${u}` : `${a}~${b}${u}`);
  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-bold">{month}월 {dest.name_ko}</h2>
        <Link to={`/when-to-dive/${dest.country_code.toLowerCase()}/${dest.slug}`} className="text-xs text-primary underline">12달 모두 보기</Link>
      </div>
      {!row ? <p className="text-sm text-muted-foreground">이 달 자료는 아직 없어요.</p> : (
        <>
          <div className="flex flex-wrap gap-2 text-sm">
            {row.dive_quality && <span className={cn("rounded px-2 py-0.5 font-semibold", CELL[row.dive_quality])}>{QUALITY_LABEL[row.dive_quality]}</span>}
            {range(row.water_temp_min, row.water_temp_max, "°C") && <span>수온 {range(row.water_temp_min, row.water_temp_max, "°C")}</span>}
            {range(row.visibility_min, row.visibility_max, "m") && <span>시야 {range(row.visibility_min, row.visibility_max, "m")}</span>}
          </div>
          {row.headline && <p className="text-sm font-medium">{row.headline}</p>}
          {row.caution && !row.headline?.includes(row.caution) && <p className="text-sm text-warning-foreground">주의: {row.caution}</p>}
          <p className="text-[11px] text-muted-foreground">
            자료 수준: {CONFIDENCE_LABEL[row.confidence]}{row.data_source ? ` · ${row.data_source}` : ""}{row.confidence === "OFFICIAL" ? " · 위성은 수면 온도라 물속은 1~3°C 낮을 수 있어요" : ""}{isSeasonStale(row) ? " · 1년 넘게 다시 확인하지 않은 자료예요" : ""}
          </p>
        </>
      )}
      <TourRows dest={dest} month={month} />
    </section>
  );
}

/** /when-to-dive — 목적지 × 12달 한눈에 */
export const WhenToDive = () => {
  usePageMeta({ title: "다이빙 시즌 캘린더 - 언제 갈까?", description: "세부·오키나와·몰디브 등 다이빙 여행지의 달마다 수온·시야·추천 시기와 그 달 출발 투어", path: "/when-to-dive" });
  const { data, error } = useSeason();
  const [zone, setZone] = useState<string>("all");
  const [liveaboard, setLiveaboard] = useState(false);
  const [sortNow, setSortNow] = useState(false);
  const [purpose, setPurpose] = useState<string | null>(null);
  const [sel, setSel] = useState<{ destId: string; month: number } | null>(null);
  const nowMonth = new Date().getMonth() + 1;
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 이번 달 열이 보이도록 가로 스크롤을 옮긴다
    const el = scroller.current?.querySelector<HTMLElement>(`[data-month="${nowMonth}"]`);
    if (el && scroller.current) scroller.current.scrollLeft = el.offsetLeft - 120;
  }, [data, nowMonth]);

  if (error) return <Shell><p className="py-16 text-center text-sm text-muted-foreground">시즌 정보를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p></Shell>;
  if (!data) return <Shell><p className="py-16 text-center text-sm text-muted-foreground">불러오는 중…</p></Shell>;

  const cell = (d: Destination, m: number) => data.rows.find((r) => r.destination_id === d.id && r.month === m);
  // 권역은 자료에 있는 것만, 가까운 순서로
  const zones = ZONES.filter((z) => data.dests.some((d) => d.region === z));
  const dests = data.dests
    .filter((d) => (zone === "all" || d.region === zone) && (!liveaboard || d.product_type === "LIVEABOARD"))
    .sort((a, b) => (sortNow ? (cell(b, nowMonth)?.dive_quality ?? 0) - (cell(a, nowMonth)?.dive_quality ?? 0) : 0) || a.sort_order - b.sort_order);
  const purposeLabel = PURPOSES.find((p) => p.key === purpose)?.label;
  const selDest = sel ? data.dests.find((d) => d.id === sel.destId) ?? null : null;

  return (
    <Shell>
      <h1 className="text-xl font-bold">언제 갈까?</h1>
      <p className="text-sm text-muted-foreground">진할수록 그 달 다이빙하기 좋아요. 칸을 누르면 그 달 출발 투어가 보여요.</p>

      <div className="flex flex-wrap gap-1.5">
        {["all", ...zones].map((z) => (
          <button key={z} type="button" onClick={() => setZone(z)}
            className={cn("rounded-full border px-3 py-1 text-xs", zone === z ? "border-primary bg-primary text-primary-foreground" : "border-border")}>{z === "all" ? `전체 ${data.dests.length}곳` : z}</button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" onClick={() => setLiveaboard(!liveaboard)}
          className={cn("rounded-full border px-3 py-1 text-xs", liveaboard ? "border-primary bg-primary/15 font-semibold" : "border-border")}>리브어보드</button>
        <button type="button" onClick={() => setSortNow(!sortNow)}
          className={cn("rounded-full border px-3 py-1 text-xs", sortNow ? "border-primary bg-primary/15 font-semibold" : "border-border")}>{nowMonth}월에 좋은 순</button>
        <span className="mx-1 w-px bg-border" />
        {PURPOSES.map((p) => (
          <button key={p.key} type="button" onClick={() => setPurpose(purpose === p.key ? null : p.key)}
            className={cn("rounded-full border px-3 py-1 text-xs", purpose === p.key ? "border-primary bg-primary/15 font-semibold" : "border-border")}>{p.label}</button>
        ))}
      </div>

      <div ref={scroller} className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-max min-w-full border-separate border-spacing-1 p-2 text-xs">
          <thead>
            <tr>
              <th className="sticky left-0 z-10 bg-card px-2 text-left font-medium text-muted-foreground">목적지</th>
              {MONTHS.map((m) => <th key={m} data-month={m} className={cn("w-11 font-medium", m === nowMonth ? "text-primary" : "text-muted-foreground")}>{m}월</th>)}
            </tr>
          </thead>
          <tbody>
            {dests.length === 0 && <tr><td colSpan={13} className="p-6 text-center text-muted-foreground">조건에 맞는 목적지가 없어요.</td></tr>}
            {dests.map((d) => (
              <tr key={d.id}>
                <th className="sticky left-0 z-10 bg-card px-2 text-left font-semibold">
                  <Link to={`/when-to-dive/${d.country_code.toLowerCase()}/${d.slug}`} title={d.name_ko} className="block max-w-[8.5rem] truncate hover:underline">{d.name_ko.replace(/ \(.*\)$/, "")}</Link>
                  <span className="block max-w-[8.5rem] truncate text-[11px] font-normal text-muted-foreground">{d.country_ko}{d.product_type === "LIVEABOARD" ? " · 리브어보드" : ""}</span>
                </th>
                {MONTHS.map((m) => {
                  const r = cell(d, m);
                  const dim = purpose && r && !(r.best_for ?? "").includes(purposeLabel ?? "");
                  const active = sel?.destId === d.id && sel.month === m;
                  return (
                    <td key={m}>
                      <button type="button" onClick={() => setSel({ destId: d.id, month: m })}
                        aria-label={`${d.name_ko} ${m}월 ${r?.dive_quality ? QUALITY_LABEL[r.dive_quality] : "자료 없음"}`}
                        className={cn("relative h-9 w-11 rounded-md text-[11px] transition",
                          r?.dive_quality ? CELL[r.dive_quality] : "border border-dashed border-border text-muted-foreground",
                          dim && "opacity-30", active && "ring-2 ring-foreground", m === nowMonth && !active && "ring-1 ring-primary")}>
                        {r?.dive_quality ? QUALITY_LABEL[r.dive_quality].slice(0, 2) : "·"}
                        {r && isSeasonStale(r) && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-warning" title="1년 넘게 확인 안 함" />}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground">점선 칸 = 아직 자료 없음 · 노란 점 = 1년 넘게 다시 확인하지 않은 자료</p>

      {selDest && sel ? <MonthCard dest={selDest} row={cell(selDest, sel.month)} month={sel.month} />
        : <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">위 표에서 칸 하나를 눌러 보세요.</p>}
    </Shell>
  );
};

/** /when-to-dive/:country/:slug — 한 목적지의 12달 */
export const WhenToDiveDestination = () => {
  const { slug } = useParams();
  const { data, error } = useSeason();
  const dest = data?.dests.find((d) => d.slug === slug) ?? null;
  const destRows = dest ? (data?.rows ?? []).filter((r) => r.destination_id === dest.id) : [];
  // 수온이 전부 위성 공식 관측인 곳만 검색에 연다("대략" 자료는 숨김) — api/_lib/pageHtml.js seasonIndexable 과 같은 기준
  usePageMeta({
    title: `${dest?.name_ko ?? "목적지"} 다이빙 시즌·시기·수온 - 언제 갈까?`,
    description: `${dest?.name_ko ?? ""} 달마다 수온·시야·추천 시기와 출발 투어`,
    path: dest ? `/when-to-dive/${dest.country_code.toLowerCase()}/${dest.slug}` : undefined,
    noindex: !destRows.length || destRows.some((r) => r.confidence !== "OFFICIAL"),
  });
  if (error) return <Shell><p className="py-16 text-center text-sm text-muted-foreground">시즌 정보를 불러오지 못했어요.</p></Shell>;
  if (!data) return <Shell><p className="py-16 text-center text-sm text-muted-foreground">불러오는 중…</p></Shell>;
  if (!dest) return <Shell><p className="py-16 text-center text-sm text-muted-foreground">이 목적지를 찾을 수 없어요. <Link to="/when-to-dive" className="underline">전체 보기</Link></p></Shell>;

  const rows = data.rows.filter((r) => r.destination_id === dest.id);
  const rated = rows.filter((r) => r.dive_quality);
  const top = Math.max(0, ...rated.map((r) => r.dive_quality ?? 0));
  // 모든 달 점수가 같으면 "추천 달"은 의미가 없으니 숨긴다
  const best = rated.some((r) => (r.dive_quality ?? 0) < top) ? rated.filter((r) => r.dive_quality === top).slice(0, 3) : [];

  return (
    <Shell>
      <Link to="/when-to-dive" className="text-xs text-muted-foreground underline">← 시즌 캘린더</Link>
      <h1 className="text-xl font-bold">{dest.name_ko} 다이빙, 언제 갈까?</h1>
      <p className="text-sm text-muted-foreground">{dest.country_ko}{dest.region && dest.region !== dest.country_ko ? ` · ${dest.region}` : ""}{dest.product_type === "LIVEABOARD" ? " · 리브어보드" : ""}</p>
      {best.length > 0 && <p className="text-sm">추천 달: <b>{best.map((r) => `${r.month}월`).join(", ")}</b></p>}
      <div className="overflow-x-auto rounded-xl border border-border bg-card">
        <table className="w-full text-sm">
          <thead className="text-xs text-muted-foreground">
            <tr><th className="p-2 text-left">달</th><th className="p-2 text-left">평가</th><th className="p-2 text-left">수온</th><th className="p-2 text-left">시야</th><th className="p-2 text-left">한 줄</th></tr>
          </thead>
          <tbody>
            {MONTHS.map((m) => {
              const r = rows.find((x) => x.month === m);
              return (
                <tr key={m} className="border-t border-border">
                  <td className="whitespace-nowrap p-2 font-medium">{m}월</td>
                  <td className="p-2">{r?.dive_quality ? <span className={cn("whitespace-nowrap rounded px-2 py-0.5 text-xs", CELL[r.dive_quality])}>{QUALITY_LABEL[r.dive_quality]}</span> : <span className="text-muted-foreground">-</span>}</td>
                  <td className="whitespace-nowrap p-2">{r?.water_temp_min != null ? `${r.water_temp_min}~${r.water_temp_max ?? r.water_temp_min}°C` : "-"}</td>
                  <td className="whitespace-nowrap p-2">{r?.visibility_min != null ? `${r.visibility_min}~${r.visibility_max ?? r.visibility_min}m` : "-"}</td>
                  <td className="p-2 text-muted-foreground">{r?.headline ?? ""}{r?.caution && !r.headline?.includes(r.caution) ? ` · 주의: ${r.caution}` : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted-foreground">자료 수준: {rows[0] ? CONFIDENCE_LABEL[rows[0].confidence] : "-"}{rows[0]?.data_source ? ` · ${rows[0].data_source}` : ""} · 위성 수온은 수면 기준이고, 현지 사정에 따라 달라질 수 있어요.</p>
      <h2 className="pt-2 text-base font-bold">예약할 수 있는 {dest.name_ko} 투어</h2>
      <TourRows dest={dest} month={null} />
    </Shell>
  );
};

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-full bg-gradient-surface pb-20 md:pb-12">
      <AppHeader title="언제 갈까?" />
      <main className="mx-auto w-full max-w-md space-y-4 px-4 py-6 md:max-w-4xl md:px-6">{children}</main>
      <BusinessFooter />
      <BottomNav />
    </div>
  );
}

/** /when-to-dive/month/:month — "12월 다이빙하기 좋은 곳" 검색어용. 수온이 공식 관측인 곳만 그 달 평가 순으로. */
export const WhenToDiveMonth = () => {
  const month = Number(useParams().month);
  const valid = Number.isInteger(month) && month >= 1 && month <= 12;
  const { data, error } = useSeason();
  usePageMeta({
    title: `${month}월 다이빙하기 좋은 곳 - 수온·시야로 고른 추천 여행지`,
    description: `${month}월에 다이빙하기 좋은 국내·해외 여행지를 수온·시야·시즌 평가 순으로 모았어요.`,
    path: valid ? `/when-to-dive/month/${month}` : undefined,
    noindex: !valid,
  });
  if (!valid) return <Shell><p className="py-16 text-center text-sm text-muted-foreground">달을 찾을 수 없어요. <Link to="/when-to-dive" className="underline">전체 보기</Link></p></Shell>;
  if (error) return <Shell><p className="py-16 text-center text-sm text-muted-foreground">시즌 정보를 불러오지 못했어요.</p></Shell>;
  if (!data) return <Shell><p className="py-16 text-center text-sm text-muted-foreground">불러오는 중…</p></Shell>;
  const list = data.dests
    .filter((d) => {
      const rows = data.rows.filter((r) => r.destination_id === d.id);
      return rows.length > 0 && rows.every((r) => r.confidence === "OFFICIAL");
    })
    .map((d) => ({ d, row: data.rows.find((r) => r.destination_id === d.id && r.month === month) }))
    .filter((x) => (x.row?.dive_quality ?? 0) >= 4)
    .sort((a, b) => (b.row?.dive_quality ?? 0) - (a.row?.dive_quality ?? 0));
  return (
    <Shell>
      <Link to="/when-to-dive" className="text-xs text-muted-foreground underline">← 시즌 캘린더</Link>
      <h1 className="text-xl font-bold">{month}월 다이빙하기 좋은 곳</h1>
      <p className="text-sm text-muted-foreground">수온·시야 기준으로 {month}월 평가가 '좋음' 이상인 여행지 {list.length}곳이에요.</p>
      <ul className="divide-y divide-border rounded-xl border border-border bg-card">
        {list.map(({ d, row }) => (
          <li key={d.id} className="p-3 text-sm">
            <Link to={`/when-to-dive/${d.country_code.toLowerCase()}/${d.slug}`} className="font-semibold underline">{d.name_ko}</Link>
            <span className="text-muted-foreground"> · {d.country_ko} · {QUALITY_LABEL[row?.dive_quality ?? 0]}{row?.water_temp_min != null ? ` · 수온 ${row.water_temp_min}~${row.water_temp_max}°C` : ""}</span>
            {row?.headline && <p className="text-xs text-muted-foreground">{row.headline}</p>}
          </li>
        ))}
      </ul>
      <p className="text-sm">{MONTHS.map((m) => <Link key={m} to={`/when-to-dive/month/${m}`} className={cn("mr-2 underline", m === month && "font-bold")}>{m}월</Link>)}</p>
    </Shell>
  );
};
