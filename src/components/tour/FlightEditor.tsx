import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { flightApi } from "@/lib/featureApi";
import { AIRLINES, AIRPORTS, isStale, isoToLocal, localToIso, parseFlights, type FlightDirection, type FlightStatus, type TourFlight } from "@/lib/flights";

interface Form {
  id?: string;
  direction: FlightDirection;
  flight_no: string;
  dep_airport: string; dep_date: string; dep_time: string; dep_tz: string;
  arr_airport: string; arr_date: string; arr_time: string; arr_tz: string;
  terminal_dep: string; terminal_arr: string;
  pickup_buffer_min: number;
  status: FlightStatus;
  note: string;
  last_verified_at: string | null;
  unsure: string[];
}

const TZS = Array.from(new Set(Object.values(AIRPORTS).map((a) => a.tz)));
const tzOf = (code: string, fallback: string) => AIRPORTS[code]?.tz ?? fallback;

function fromRow(f: TourFlight): Form {
  const d = isoToLocal(f.dep_at, f.dep_tz), a = isoToLocal(f.arr_at, f.arr_tz);
  return {
    id: f.id, direction: f.direction, flight_no: f.flight_no,
    dep_airport: f.dep_airport, dep_date: d.date, dep_time: d.time, dep_tz: f.dep_tz,
    arr_airport: f.arr_airport, arr_date: a.date, arr_time: a.time, arr_tz: f.arr_tz,
    terminal_dep: f.terminal_dep ?? "", terminal_arr: f.terminal_arr ?? "",
    pickup_buffer_min: f.pickup_buffer_min, status: f.status, note: f.note ?? "", last_verified_at: f.last_verified_at, unsure: [],
  };
}

const blank = (direction: FlightDirection): Form => ({
  direction, flight_no: "", dep_airport: direction === "OUTBOUND" ? "ICN" : "", dep_date: "", dep_time: "", dep_tz: "Asia/Seoul",
  arr_airport: direction === "INBOUND" ? "ICN" : "", arr_date: "", arr_time: "", arr_tz: "Asia/Seoul",
  terminal_dep: "", terminal_arr: "", pickup_buffer_min: 60, status: "SCHEDULED", note: "", last_verified_at: null, unsure: [],
});

/** 강사(투어 수정 화면)·관리자 공용 항공편 입력. 붙여넣기 → 자동 채움 → 확인 후 저장. */
export function FlightEditor({ tourId, tourStartDate }: { tourId: string; tourStartDate?: string }) {
  const { toast } = useToast();
  const [forms, setForms] = useState<Form[]>([]);
  const [paste, setPaste] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () => flightApi.forTour(tourId).then((rows) => setForms(rows.map(fromRow))).catch(() => setForms([]));
  useEffect(() => { load(); }, [tourId]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (i: number, patch: Partial<Form>) => setForms((fs) => fs.map((f, j) => (j === i ? { ...f, ...patch, unsure: f.unsure.filter((k) => !(k in patch)) } : f)));

  const readPaste = () => {
    const year = Number((tourStartDate ?? new Date().toISOString()).slice(0, 4));
    const drafts = parseFlights(paste, year);
    if (drafts.length === 0) return toast({ title: "편명을 찾지 못했어요", description: "아래 칸에 직접 적어 주세요. 예: KE631 인천→세부 1/15 20:35", variant: "destructive" });
    setForms((fs) => {
      const next = [...fs];
      drafts.slice(0, 2).forEach((d, k) => {
        const direction: FlightDirection = k === 0 ? "OUTBOUND" : "INBOUND";
        const i = next.findIndex((f) => f.direction === direction);
        const base = i >= 0 ? next[i] : blank(direction);
        const form: Form = {
          ...base, flight_no: d.flight_no, dep_airport: d.dep_airport, arr_airport: d.arr_airport,
          dep_date: d.dep_date, dep_time: d.dep_time, arr_date: d.arr_date, arr_time: d.arr_time,
          dep_tz: tzOf(d.dep_airport, base.dep_tz), arr_tz: tzOf(d.arr_airport, base.arr_tz),
          terminal_dep: d.terminal_dep || base.terminal_dep, terminal_arr: d.terminal_arr || base.terminal_arr, unsure: d.unsure,
        };
        if (i >= 0) next[i] = form; else next.push(form);
      });
      return next;
    });
    toast({ title: `${Math.min(drafts.length, 2)}편을 읽었어요`, description: "회색 칸은 짐작으로 채운 값이에요. 확인 후 저장해 주세요." });
  };

  const save = async (f: Form, extra: Partial<TourFlight> = {}) => {
    const fn = f.flight_no.replace(/\s/g, "").toUpperCase();
    if (!/^[A-Z0-9]{2}\d{1,4}$/.test(fn)) return toast({ title: "편명을 확인해 주세요", description: "예: KE631, 5J189", variant: "destructive" });
    if (!/^[A-Z]{3}$/.test(f.dep_airport) || !/^[A-Z]{3}$/.test(f.arr_airport)) return toast({ title: "공항은 영문 3글자로 적어 주세요", description: "예: ICN, CEB", variant: "destructive" });
    if (!f.dep_date || !f.dep_time || !f.arr_date || !f.arr_time) return toast({ title: "출발·도착 날짜와 시각을 모두 적어 주세요", variant: "destructive" });
    const dep_at = localToIso(f.dep_date, f.dep_time, f.dep_tz), arr_at = localToIso(f.arr_date, f.arr_time, f.arr_tz);
    if (Date.parse(arr_at) <= Date.parse(dep_at)) return toast({ title: "도착이 출발보다 빨라요", description: "도착 날짜(다음날 도착인지)를 확인해 주세요.", variant: "destructive" });
    const code = fn.slice(0, 2);
    setBusy(true);
    try {
      await flightApi.save({
        id: f.id, tour_id: tourId, direction: f.direction, airline_code: code, airline_name: AIRLINES[code]?.ko ?? null, flight_no: fn,
        dep_airport: f.dep_airport, arr_airport: f.arr_airport, dep_at, arr_at, dep_tz: f.dep_tz, arr_tz: f.arr_tz,
        terminal_dep: f.terminal_dep || null, terminal_arr: f.terminal_arr || null, pickup_buffer_min: f.pickup_buffer_min,
        status: f.status, note: f.note.slice(0, 200) || null, ...extra,
      });
      toast({ title: "항공편을 저장했어요", description: f.id ? "바뀐 내용이 있으면 예약한 분들께 자동으로 알려요." : undefined });
      load();
    } catch (e) {
      toast({ title: "저장하지 못했어요", description: (e as Error).message, variant: "destructive" });
    } finally { setBusy(false); }
  };

  const remove = async (f: Form, i: number) => {
    if (!f.id) return setForms((fs) => fs.filter((_, j) => j !== i));
    if (!confirm("이 항공편을 지울까요?")) return;
    try { await flightApi.remove(f.id); load(); } catch (e) { toast({ title: "지우지 못했어요", description: (e as Error).message, variant: "destructive" }); }
  };

  const field = (f: Form, i: number, key: keyof Form, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <label className="space-y-1 text-xs">
      <span className="text-muted-foreground">{label}</span>
      <Input value={String(f[key] ?? "")} className={f.unsure.includes(key) ? "bg-muted text-muted-foreground" : ""}
        onChange={(e) => {
          const v = props.type === "number" ? Number(e.target.value) : e.target.value;
          const patch: Partial<Form> = { [key]: typeof v === "string" && (key === "dep_airport" || key === "arr_airport" || key === "flight_no") ? v.toUpperCase() : v } as Partial<Form>;
          if (key === "dep_airport") patch.dep_tz = tzOf(String(patch.dep_airport), f.dep_tz);
          if (key === "arr_airport") patch.arr_tz = tzOf(String(patch.arr_airport), f.arr_tz);
          set(i, patch);
        }} {...props} />
    </label>
  );

  const tzSelect = (f: Form, i: number, key: "dep_tz" | "arr_tz", airport: string) => AIRPORTS[airport] ? null : (
    <label className="space-y-1 text-xs">
      <span className="text-muted-foreground">시간대(목록에 없는 공항)</span>
      <select className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" value={f[key]} onChange={(e) => set(i, { [key]: e.target.value } as Partial<Form>)}>
        {TZS.map((tz) => <option key={tz} value={tz}>{tz}</option>)}
      </select>
    </label>
  );

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-sm font-semibold">항공사 메일·예약 문자를 그대로 붙여 넣으세요</p>
        <Textarea rows={4} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={"예) KE631 인천(ICN) 2027-01-15 20:35 → 세부(CEB) 00:15+1\nKE632 세부 1월 19일 오전 1:25 출발 인천 06:40 도착"} />
        <Button type="button" variant="outline" size="sm" onClick={readPaste} disabled={!paste.trim()}>붙여넣은 글 읽기</Button>
      </div>

      {forms.map((f, i) => (
        <div key={f.id ?? `new-${i}`} className="space-y-3 rounded-lg border border-border p-3">
          <div className="flex flex-wrap items-center gap-2">
            <select className="h-9 rounded-md border border-input bg-background px-2 text-sm font-semibold" value={f.direction} onChange={(e) => set(i, { direction: e.target.value as FlightDirection })}>
              <option value="OUTBOUND">가는 편</option><option value="INBOUND">오는 편</option>
            </select>
            {f.id && (
              <select className="h-9 rounded-md border border-input bg-background px-2 text-sm" value={f.status} onChange={(e) => set(i, { status: e.target.value as FlightStatus })}>
                <option value="SCHEDULED">예정대로</option><option value="CHANGED">시간 변경</option><option value="CANCELLED">결항·취소</option>
              </select>
            )}
            {f.id && <span className="text-xs text-muted-foreground">마지막 확인 {f.last_verified_at ?? "없음"}</span>}
            {f.id && isStale({ dep_at: localToIso(f.dep_date, f.dep_time, f.dep_tz), last_verified_at: f.last_verified_at } as TourFlight) && <span className="text-xs text-warning-foreground">출발이 다가와요. 시간이 맞는지 다시 확인해 주세요.</span>}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {field(f, i, "flight_no", "편명", { placeholder: "KE631" })}
            {field(f, i, "pickup_buffer_min", "도착 후 픽업까지(분)", { type: "number", min: 0, max: 600 })}
            {field(f, i, "terminal_dep", "출발 터미널", { placeholder: "T2" })}
            {field(f, i, "terminal_arr", "도착 터미널", { placeholder: "T1" })}
            {field(f, i, "dep_airport", "출발 공항", { placeholder: "ICN", maxLength: 3 })}
            {field(f, i, "dep_date", "출발 날짜(현지)", { type: "date" })}
            {field(f, i, "dep_time", "출발 시각(현지)", { type: "time" })}
            {tzSelect(f, i, "dep_tz", f.dep_airport)}
            {field(f, i, "arr_airport", "도착 공항", { placeholder: "CEB", maxLength: 3 })}
            {field(f, i, "arr_date", "도착 날짜(현지)", { type: "date" })}
            {field(f, i, "arr_time", "도착 시각(현지)", { type: "time" })}
            {tzSelect(f, i, "arr_tz", f.arr_airport)}
          </div>
          {field(f, i, "note", "메모(선택, 200자)", { placeholder: "예) 인천 3층 K카운터 앞에서 만나요" })}
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" disabled={busy} onClick={() => save(f)}>저장</Button>
            {f.id && <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => save(f, { status: "SCHEDULED", last_verified_at: new Date().toISOString().slice(0, 10) })}>시간 그대로 맞음(확인 완료)</Button>}
            <Button type="button" size="sm" variant="ghost" onClick={() => remove(f, i)}>지우기</Button>
          </div>
        </div>
      ))}

      <div className="flex gap-2">
        {!forms.some((f) => f.direction === "OUTBOUND") && <Button type="button" variant="outline" size="sm" onClick={() => setForms((fs) => [...fs, blank("OUTBOUND")])}>+ 가는 편 직접 입력</Button>}
        {!forms.some((f) => f.direction === "INBOUND") && <Button type="button" variant="outline" size="sm" onClick={() => setForms((fs) => [...fs, blank("INBOUND")])}>+ 오는 편 직접 입력</Button>}
      </div>
    </div>
  );
}
