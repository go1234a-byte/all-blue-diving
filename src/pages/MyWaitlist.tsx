import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AppHeader } from "@/components/layout/AppHeader";
import { BottomNav } from "@/components/layout/BottomNav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { formatDateKR } from "@/lib/dates";
import { formatKRW } from "@/lib/pricing";
import { waitlistApi, WAITLIST_STATUS_LABEL, type MyWaitlist as Row } from "@/lib/featureApi";
import { useCountdown } from "@/hooks/useCountdown";

function Remain({ until }: { until: string }) {
  const left = useCountdown(until);
  return <span className="font-mono text-sm font-semibold text-warning-foreground">{left}</span>;
}

/** 내 취소 자리 대기 목록 */
const MyWaitlist = () => {
  const { toast } = useToast();
  const [rows, setRows] = useState<Row[] | null>(null);
  const load = () => waitlistApi.mine().then(setRows).catch((e) => { setRows([]); toast({ title: "목록을 못 불러왔어요", description: (e as Error).message, variant: "destructive" }); });
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cancel = async (id: string) => {
    if (!confirm("대기를 취소할까요? 순번이 사라져요.")) return;
    try { await waitlistApi.cancel(id); load(); } catch (e) { toast({ title: "취소하지 못했어요", description: (e as Error).message, variant: "destructive" }); }
  };

  const active = rows?.filter((r) => r.status === "waiting" || r.status === "notified") ?? [];
  const past = rows?.filter((r) => !(r.status === "waiting" || r.status === "notified")) ?? [];

  const card = (r: Row) => (
    <div key={r.id} className="space-y-2 rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-2">
        <Link to={`/tour/${r.tour_id}`} className="min-w-0 font-semibold text-foreground hover:underline">{r.tour_title}</Link>
        <Badge variant={r.status === "notified" ? "default" : "outline"} className="shrink-0">{WAITLIST_STATUS_LABEL[r.status]}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">{formatDateKR(r.start_date)} 출발 · {formatKRW(r.base_price)}~</p>
      {r.status === "waiting" && <p className="text-sm">대기 <b>{r.position ?? "-"}번째</b> · 알림 {r.notify_count}/3회</p>}
      {r.status === "notified" && r.expires_at && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-primary/10 p-3">
          <p className="text-sm">자리가 났어요! 남은 시간 <Remain until={r.expires_at} /></p>
          <Button asChild size="sm" variant="cta"><Link to={`/waitlist/${r.id}/claim`}>확정하기</Link></Button>
        </div>
      )}
      {(r.status === "waiting" || r.status === "notified") && (
        <button type="button" onClick={() => cancel(r.id)} className="text-xs text-muted-foreground underline">대기 취소</button>
      )}
    </div>
  );

  return (
    <div className="min-h-full bg-gradient-surface pb-20 md:pb-12">
      <AppHeader title="자리 알림 대기" />
      <main className="mx-auto w-full max-w-md space-y-4 px-4 py-6">
        <h1 className="text-lg font-bold text-foreground">자리 알림 대기</h1>
        <p className="text-xs text-muted-foreground">마감된 투어에 자리가 나면 순서대로 알려드려요. 알림 후 30분 안에 확정하지 않으면 다음 분께 넘어가고 순번은 그대로 남아요.</p>
        {rows === null ? <p className="py-10 text-center text-sm text-muted-foreground">불러오는 중…</p>
          : active.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">기다리는 투어가 없어요. 마감된 투어에서 "자리 나면 알림 받기"를 눌러 보세요.</p>
          : active.map(card)}
        {past.length > 0 && (
          <details className="pt-2">
            <summary className="cursor-pointer text-sm text-muted-foreground">지난 대기 {past.length}건</summary>
            <div className="mt-3 space-y-3 opacity-80">{past.map(card)}</div>
          </details>
        )}
      </main>
      <BottomNav />
    </div>
  );
};
export default MyWaitlist;
