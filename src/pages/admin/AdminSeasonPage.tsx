import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { CONFIDENCE_LABEL, QUALITY_LABEL, isSeasonStale, loadSeason, seasonApi, type Destination, type SeasonRow } from "@/lib/featureApi";

type Edit = Omit<SeasonRow, "destination_id" | "verified_at" | "id">;
const empty = (month: number): Edit => ({ month, dive_quality: null, water_temp_min: null, water_temp_max: null, visibility_min: null, visibility_max: null, best_for: null, headline: null, caution: null, confidence: "ROUGH", data_source: null });
const num = (v: string) => (v.trim() === "" ? null : Number(v));

/** 관리자 — 목적지 하나의 12달을 한 표에서 고치고 한 번에 저장. 평가 칸에서 숫자 1~5 키로 바로 입력. */
const AdminSeasonPage = () => {
  const { toast } = useToast();
  const [dests, setDests] = useState<Destination[]>([]);
  const [rows, setRows] = useState<SeasonRow[]>([]);
  const [destId, setDestId] = useState("");
  const [edit, setEdit] = useState<Edit[]>([]);
  const [busy, setBusy] = useState(false);
  const [newDest, setNewDest] = useState({ slug: "", name_ko: "", country_code: "PH", country_ko: "필리핀", keywords: "" });

  const load = async (keep?: string) => {
    const d = await loadSeason(true);
    // 관리자는 숨긴 목적지도 봐야 해서 따로 받는다
    const all = await seasonApi.destinations();
    setDests(all); setRows(d.rows);
    const id = keep ?? all[0]?.id ?? "";
    setDestId(id);
  };
  useEffect(() => { load().catch((e) => toast({ title: "불러오지 못했어요", description: (e as Error).message, variant: "destructive" })); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    setEdit(Array.from({ length: 12 }, (_, i) => {
      const r = rows.find((x) => x.destination_id === destId && x.month === i + 1);
      if (!r) return empty(i + 1);
      const { destination_id: _d, verified_at: _v, id: _i, ...rest } = r; // eslint-disable-line @typescript-eslint/no-unused-vars
      return rest;
    }));
  }, [destId, rows]);

  const set = (i: number, patch: Partial<Edit>) => setEdit((es) => es.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const dest = dests.find((d) => d.id === destId);
  const verifiedAt = rows.find((r) => r.destination_id === destId)?.verified_at ?? null;

  const saveAll = async () => {
    setBusy(true);
    try { await seasonApi.save(destId, edit.filter((e) => e.dive_quality != null || e.headline)); toast({ title: "12달을 저장했어요" }); await load(destId); }
    catch (e) { toast({ title: "저장하지 못했어요", description: (e as Error).message, variant: "destructive" }); }
    finally { setBusy(false); }
  };
  const verify = async () => {
    try { await seasonApi.verify(destId); toast({ title: "검토 완료로 표시했어요" }); await load(destId); }
    catch (e) { toast({ title: "처리하지 못했어요", description: (e as Error).message, variant: "destructive" }); }
  };
  const addDest = async () => {
    if (!/^[a-z0-9-]+$/.test(newDest.slug) || !newDest.name_ko) return toast({ title: "주소용 영문(slug)과 이름을 적어 주세요", variant: "destructive" });
    try {
      await seasonApi.upsertDestination({ slug: newDest.slug, name_ko: newDest.name_ko, country_code: newDest.country_code.toUpperCase(), country_ko: newDest.country_ko, match_keywords: newDest.keywords.split(",").map((s) => s.trim()).filter(Boolean), is_active: true, sort_order: dests.length + 1 });
      toast({ title: "목적지를 추가했어요" }); setNewDest({ ...newDest, slug: "", name_ko: "", keywords: "" }); await load();
    } catch (e) { toast({ title: "추가하지 못했어요", description: (e as Error).message, variant: "destructive" }); }
  };

  const cellInput = (i: number, key: keyof Edit, w = "w-16") => (
    <Input className={cn("h-8 px-1.5 text-xs", w)} value={edit[i]?.[key] == null ? "" : String(edit[i][key])}
      onChange={(e) => set(i, { [key]: ["water_temp_min", "water_temp_max", "visibility_min", "visibility_max"].includes(key) ? num(e.target.value) : e.target.value || null } as Partial<Edit>)} />
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {dests.map((d) => (
          <button key={d.id} type="button" onClick={() => setDestId(d.id)} className={cn("rounded-full border px-3 py-1 text-sm", d.id === destId ? "border-primary bg-primary text-primary-foreground" : "border-border", !d.is_active && "opacity-50")}>{d.name_ko}</button>
        ))}
      </div>
      {dest && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="font-bold">{dest.name_ko}</h2>
            <span className="text-xs text-muted-foreground">찾는 말: {dest.match_keywords.join(", ") || "-"}</span>
            {!verifiedAt ? <Badge variant="outline">검토 안 함</Badge> : isSeasonStale({ verified_at: verifiedAt }) ? <Badge variant="destructive">1년 넘음 · 다시 검토</Badge> : <Badge variant="outline">검토 {verifiedAt.slice(0, 10)}</Badge>}
          </div>
          <div className="overflow-x-auto">
            <table className="text-xs">
              <thead className="text-muted-foreground">
                <tr><th className="p-1">달</th><th className="p-1">평가(1~5)</th><th className="p-1">수온 최저/최고</th><th className="p-1">시야 최저/최고</th><th className="p-1">좋은 목적</th><th className="p-1">한 줄</th><th className="p-1">주의</th><th className="p-1">자료 수준</th><th className="p-1">출처</th></tr>
              </thead>
              <tbody>
                {edit.map((e, i) => (
                  <tr key={e.month} className={cn(e.dive_quality == null && "bg-muted/40")}>
                    <td className="p-1 font-semibold">{e.month}월{e.dive_quality == null && <span className="ml-1 text-[10px] text-warning-foreground">빈칸</span>}</td>
                    <td className="p-1">
                      <Input className="h-8 w-20 px-1.5 text-xs" value={e.dive_quality ? `${e.dive_quality} ${QUALITY_LABEL[e.dive_quality]}` : ""} placeholder="1~5"
                        onKeyDown={(k) => { if (/^[1-5]$/.test(k.key)) { k.preventDefault(); set(i, { dive_quality: Number(k.key) }); } if (k.key === "Backspace" || k.key === "Delete") set(i, { dive_quality: null }); }}
                        onChange={() => undefined} />
                    </td>
                    <td className="space-x-1 whitespace-nowrap p-1">{cellInput(i, "water_temp_min", "w-12 inline-flex")}{cellInput(i, "water_temp_max", "w-12 inline-flex")}</td>
                    <td className="space-x-1 whitespace-nowrap p-1">{cellInput(i, "visibility_min", "w-12 inline-flex")}{cellInput(i, "visibility_max", "w-12 inline-flex")}</td>
                    <td className="p-1">{cellInput(i, "best_for", "w-28")}</td>
                    <td className="p-1">{cellInput(i, "headline", "w-48")}</td>
                    <td className="p-1">{cellInput(i, "caution", "w-32")}</td>
                    <td className="p-1">
                      <select className="h-8 rounded-md border border-input bg-background px-1 text-xs" value={e.confidence} onChange={(ev) => set(i, { confidence: ev.target.value as Edit["confidence"] })}>
                        {Object.entries(CONFIDENCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                      </select>
                    </td>
                    <td className="p-1">{cellInput(i, "data_source", "w-32")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[11px] text-muted-foreground">좋은 목적 예: 스쿠버, 프리다이빙, 초보, 대형어, 마크로, 골프(쉼표로). 평가 칸을 누르고 숫자 키 1~5를 누르세요.</p>
          <div className="flex gap-2">
            <Button size="sm" disabled={busy} onClick={saveAll}>12달 모두 저장</Button>
            <Button size="sm" variant="outline" onClick={verify}>검토 완료</Button>
          </div>
        </div>
      )}
      <details className="rounded-xl border border-border bg-card p-3">
        <summary className="cursor-pointer text-sm font-semibold">목적지 추가</summary>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Input placeholder="slug (예: bohol)" value={newDest.slug} onChange={(e) => setNewDest({ ...newDest, slug: e.target.value.toLowerCase() })} />
          <Input placeholder="이름 (예: 보홀)" value={newDest.name_ko} onChange={(e) => setNewDest({ ...newDest, name_ko: e.target.value })} />
          <Input placeholder="나라 코드 (PH)" value={newDest.country_code} onChange={(e) => setNewDest({ ...newDest, country_code: e.target.value })} />
          <Input placeholder="나라 이름" value={newDest.country_ko} onChange={(e) => setNewDest({ ...newDest, country_ko: e.target.value })} />
          <Input placeholder="찾는 말(쉼표로)" value={newDest.keywords} onChange={(e) => setNewDest({ ...newDest, keywords: e.target.value })} />
        </div>
        <Button size="sm" className="mt-2" onClick={addDest}>추가</Button>
      </details>
    </div>
  );
};
export default AdminSeasonPage;
