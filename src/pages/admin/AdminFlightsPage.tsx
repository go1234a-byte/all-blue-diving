import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { FlightEditor } from "@/components/tour/FlightEditor";
import { formatDateKR } from "@/lib/dates";
import { flightApi } from "@/lib/featureApi";

type Missing = Awaited<ReturnType<typeof flightApi.missing>>[number];

/** 관리자 — 항공편을 아직 안 적은 예정 투어. 강사 대신 바로 입력할 수 있다. */
const AdminFlightsPage = () => {
  const [list, setList] = useState<Missing[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const load = () => flightApi.missing().then(setList).catch(() => setList([]));
  useEffect(() => { load(); }, []);
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">출발 예정인데 강사 항공편이 비어 있는 투어예요. 강사에게 "투어 수정 → 내가 타는 항공편"을 부탁하거나 여기서 바로 적어 주세요.</p>
      {list === null ? <p className="text-sm text-muted-foreground">불러오는 중…</p> : list.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">빠진 항공편이 없어요.</p> : list.map((m) => (
        <div key={m.tour_id} className="rounded-xl border border-border bg-card p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Link to={`/tour/${m.tour_id}`} className="min-w-0 flex-1 truncate font-semibold hover:underline">{m.title}</Link>
            <span className="text-xs text-muted-foreground">{formatDateKR(m.start_date)} 출발</span>
            <Button size="sm" variant="outline" onClick={() => setOpen(open === m.tour_id ? null : m.tour_id)}>{open === m.tour_id ? "닫기" : "항공편 입력"}</Button>
          </div>
          {open === m.tour_id && <div className="mt-3 border-t border-border pt-3"><FlightEditor tourId={m.tour_id} tourStartDate={m.start_date} /></div>}
        </div>
      ))}
      {list && list.length > 0 && <Button variant="ghost" size="sm" onClick={load}>목록 새로고침</Button>}
    </div>
  );
};
export default AdminFlightsPage;
