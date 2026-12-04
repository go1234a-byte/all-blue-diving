import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { waitlistApi, type TourWaitState } from "@/lib/featureApi";
import { track } from "@/lib/track";

/** 정원이 찬 투어에서 "예약 불가" 대신 보여주는 취소 자리 알림 버튼. */
export function WaitlistButton({ tourId, isLoggedIn, source = "tour_detail", className }: { tourId: string; isLoggedIn: boolean; source?: "tour_detail" | "season_calendar"; className?: string }) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [state, setState] = useState<TourWaitState | null>(null);
  const [open, setOpen] = useState(false);
  const [channel, setChannel] = useState<"push" | "email">("push");
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState<number | null>(null);

  const load = () => waitlistApi.tourState(tourId).then(setState).catch(() => setState(null));
  useEffect(() => { load(); }, [tourId]); // eslint-disable-line react-hooks/exhaustive-deps

  const mine = state?.my_status === "waiting" || state?.my_status === "notified";
  const waiting = state?.waiting_count ?? 0;

  const onClick = () => {
    if (state?.my_status === "notified" && state.my_id) return navigate(`/waitlist/${state.my_id}/claim`);
    if (mine) return navigate("/me/waitlist");
    if (!isLoggedIn) return navigate("/auth", { state: { returnTo: `/tour/${tourId}`, reason: "waitlist" } });
    setOpen(true);
  };

  const join = async () => {
    setBusy(true);
    try {
      const r = await waitlistApi.join(tourId, channel, source);
      setJoined(r.position);
      track("waitlist_join", { tour_id: tourId });
      load();
    } catch (e) {
      toast({ title: "대기 등록을 못 했어요", description: (e as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const label = state?.my_status === "notified" ? "자리 났어요 · 지금 확정하기"
    : mine ? `대기 ${state?.my_position ?? "-"}번째 · 내 대기 보기`
    : "자리 나면 알림 받기";

  return (
    <>
      <Button variant="cta" size="lg" className={className ?? "w-full"} onClick={onClick}>
        <Bell className="mr-1.5 h-4 w-4" />{label}
      </Button>
      {!mine && waiting > 0 && <p className="mt-1 text-center text-xs text-muted-foreground">지금 {waiting}명이 기다리고 있어요</p>}

      <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) setJoined(null); }}>
        <DialogContent className="max-w-sm">
          {joined == null ? (
            <>
              <DialogHeader>
                <DialogTitle>자리 나면 알려드릴게요</DialogTitle>
                <DialogDescription>
                  누가 취소하면 먼저 알려드려요. 알림 후 30분 안에 확정하지 않으면 다음 분께 넘어가고, 순번은 그대로 남아요. 한 투어에 최대 3번까지 알려드려요.
                </DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-2 gap-2">
                {(["push", "email"] as const).map((c) => (
                  <button key={c} type="button" onClick={() => setChannel(c)}
                    className={`rounded-lg border p-3 text-sm ${channel === c ? "border-primary bg-primary/10 font-semibold" : "border-border"}`}>
                    {c === "push" ? "앱 알림" : "이메일"}
                  </button>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">밤 9시~아침 8시에는 알림을 보내지 않아요(출발 이틀 전부터는 예외). 출발 3일 전에 대기가 끝나요.</p>
              <DialogFooter>
                <Button variant="cta" className="w-full" disabled={busy} onClick={join}>{busy ? "등록 중…" : "대기 등록"}</Button>
              </DialogFooter>
            </>
          ) : (
            <>
              <DialogHeader>
                <DialogTitle>대기 {joined}번째로 등록됐어요</DialogTitle>
                <DialogDescription>자리가 나면 {channel === "push" ? "앱 알림" : "이메일"}으로 바로 알려드릴게요.</DialogDescription>
              </DialogHeader>
              <DialogFooter className="gap-2">
                <Button variant="outline" asChild><Link to="/me/waitlist">내 대기 보기</Link></Button>
                <Button onClick={() => setOpen(false)}>확인</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
