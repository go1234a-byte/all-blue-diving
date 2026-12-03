import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AppHeader } from "@/components/layout/AppHeader";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/contexts/AppDataContext";
import { useCountdown } from "@/hooks/useCountdown";
import { formatDateRangeKR } from "@/lib/dates";
import { formatKRW } from "@/lib/pricing";
import { waitlistApi, type MyWaitlist } from "@/lib/featureApi";

/** 알림 받고 들어오는 화면: 남은 시간 안에 "확정" → 자리를 잡아 두고 결제 화면으로. */
const WaitlistClaim = () => {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const { getTourById } = useAppData();
  const [w, setW] = useState<MyWaitlist | null | undefined>(undefined);
  const [result, setResult] = useState<"full" | "expired" | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useEffect(() => { waitlistApi.mine().then((rows) => setW(rows.find((r) => r.id === id) ?? null)).catch(() => setW(null)); }, [id]);
  const left = useCountdown(w?.expires_at);
  const tour = w ? getTourById(w.tour_id) : undefined;

  const claim = async () => {
    setBusy(true); setErr("");
    try {
      const r = await waitlistApi.claim(id);
      if (r.result === "ok") navigate(`/checkout/${r.tour_id}`, { state: { participantCount: 1, fromWaitlist: true } });
      else setResult(r.result);
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  const timeUp = w?.status === "notified" && left === "00:00";
  const closed = result ?? (w && (w.status !== "notified" || timeUp) ? (w.status === "converted" ? null : "expired") : null);

  return (
    <div className="min-h-full bg-gradient-surface pb-12">
      <AppHeader title="자리 확정" />
      <main className="mx-auto w-full max-w-md space-y-4 px-4 py-6">
        {w === undefined ? <p className="py-16 text-center text-sm text-muted-foreground">불러오는 중…</p>
        : w === null ? <p className="py-16 text-center text-sm text-muted-foreground">이 대기를 찾을 수 없어요. <Link className="underline" to="/me/waitlist">내 대기 보기</Link></p>
        : w.status === "converted" ? (
          <div className="space-y-3 rounded-xl border border-border bg-card p-5 text-center">
            <p className="font-semibold">이미 예약을 마쳤어요</p>
            <Button asChild><Link to="/my-bookings">내 예약 보기</Link></Button>
          </div>
        ) : closed ? (
          <div className="space-y-3 rounded-xl border border-border bg-card p-5 text-center">
            <p className="font-semibold">{closed === "full" ? "아쉽게도 먼저 확정한 분이 있어요" : "확정 시간이 지났어요"}</p>
            <p className="text-sm text-muted-foreground">순번은 그대로 유지됩니다. 자리가 또 나면 다시 알려드릴게요.</p>
            <Button asChild variant="outline"><Link to="/me/waitlist">내 대기 보기</Link></Button>
          </div>
        ) : (
          <div className="space-y-4 rounded-xl border border-border bg-card p-5">
            <p className="text-sm text-primary">취소 자리가 났어요</p>
            <h1 className="text-lg font-bold">{w.tour_title}</h1>
            <p className="text-sm text-muted-foreground">{tour ? formatDateRangeKR(tour.startDate, tour.endDate) : w.start_date} · 1인 {formatKRW(w.base_price)}~</p>
            <div className="rounded-lg bg-primary/10 p-4 text-center">
              <p className="text-xs text-muted-foreground">남은 시간</p>
              <p className="font-mono text-3xl font-bold">{left}</p>
            </div>
            <Button variant="cta" size="lg" className="w-full" disabled={busy} onClick={claim}>{busy ? "자리 잡는 중…" : "확정하고 결제하기"}</Button>
            {err && <p className="text-sm text-destructive">{err}</p>}
            <p className="text-xs text-muted-foreground">확정을 누르면 결제하는 동안 자리를 잡아 둡니다. 시간 안에 결제하지 않으면 다음 분께 넘어가요.</p>
          </div>
        )}
      </main>
    </div>
  );
};
export default WaitlistClaim;
