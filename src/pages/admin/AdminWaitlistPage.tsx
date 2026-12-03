import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { formatDateKR } from "@/lib/dates";
import { waitlistApi, WAITLIST_STATUS_LABEL } from "@/lib/featureApi";

type Summary = Awaited<ReturnType<typeof waitlistApi.summary>>[number];
type Row = Awaited<ReturnType<typeof waitlistApi.rows>>[number];
const t = (iso: string | null) => (iso ? new Date(iso).toLocaleString("ko-KR", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "-");

/** 관리자 — 취소 자리 대기 현황. 수동 알림·대기 종료·자리 풀기, 실패한 알림까지 한 화면에. */
const AdminWaitlistPage = () => {
  const { toast } = useToast();
  const [list, setList] = useState<Summary[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [seats, setSeats] = useState("1");

  const loadList = () => waitlistApi.summary().then(setList).catch((e) => { setList([]); toast({ title: "불러오지 못했어요", description: (e as Error).message, variant: "destructive" }); });
  const loadRows = (tourId: string) => waitlistApi.rows(tourId).then(setRows).catch(() => setRows([]));
  useEffect(() => { loadList(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); toast({ title: ok }); loadList(); if (open) loadRows(open); }
    catch (e) { toast({ title: "처리하지 못했어요", description: (e as Error).message, variant: "destructive" }); }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">자리가 나면 1분 안에 자동으로 순서대로 알림이 나갑니다. 여기서는 막힌 경우만 손으로 처리하세요.</p>
      {list === null ? <p className="text-sm text-muted-foreground">불러오는 중…</p> : list.length === 0 ? <p className="py-10 text-center text-sm text-muted-foreground">대기 중인 투어가 없어요.</p> : (
        <div className="space-y-2">
          {list.map((s) => (
            <div key={s.tour_id} className="rounded-xl border border-border bg-card">
              <button type="button" className="flex w-full flex-wrap items-center gap-2 p-3 text-left" onClick={() => { setOpen(open === s.tour_id ? null : s.tour_id); loadRows(s.tour_id); }}>
                <span className="min-w-0 flex-1 truncate font-semibold">{s.title}</span>
                <span className="text-xs text-muted-foreground">{formatDateKR(s.start_date)}</span>
                <Badge variant="outline">빈자리 {s.free_seats}</Badge>
                <Badge variant="outline">대기 {s.waiting}</Badge>
                <Badge variant="outline">알림 중 {s.notified}</Badge>
                <Badge variant="outline">예약 전환 {s.converted}/{s.total}</Badge>
                {s.failed_notifications > 0 && <Badge variant="destructive">알림 실패 {s.failed_notifications}</Badge>}
              </button>
              {open === s.tour_id && (
                <div className="space-y-3 border-t border-border p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input type="number" min={1} max={20} value={seats} onChange={(e) => setSeats(e.target.value)} className="h-9 w-20" />
                    <Button size="sm" variant="outline" onClick={() => act(() => waitlistApi.adminRelease(s.tour_id, Number(seats)), "자리를 풀었어요. 1분 안에 대기자에게 알림이 가요.")}>자리 풀기(전화 취소 등)</Button>
                    <Link to={`/tour/${s.tour_id}`} className="text-xs text-primary underline">투어 보기</Link>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="text-muted-foreground"><tr><th className="p-1 text-left">순번</th><th className="p-1 text-left">이름</th><th className="p-1 text-left">상태</th><th className="p-1 text-left">신청</th><th className="p-1 text-left">알림</th><th className="p-1 text-left">마감</th><th className="p-1 text-left">마지막 발송</th><th /></tr></thead>
                      <tbody>
                        {rows.map((r) => (
                          <tr key={r.id} className="border-t border-border">
                            <td className="p-1">{r.position ?? "-"}</td>
                            <td className="p-1">{r.name ?? r.user_id.slice(0, 8)}</td>
                            <td className="p-1">{WAITLIST_STATUS_LABEL[r.status]}</td>
                            <td className="p-1">{t(r.joined_at)}</td>
                            <td className="p-1">{r.notify_count}/3 · {t(r.notified_at)}</td>
                            <td className="p-1">{t(r.expires_at)}</td>
                            <td className="p-1">{r.last_result ?? "-"}{r.last_error && <span className="block text-destructive">{r.last_error}</span>}</td>
                            <td className="space-x-1 whitespace-nowrap p-1">
                              {r.status === "waiting" && <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => act(() => waitlistApi.adminNotify(r.id), "알림을 보냈어요")}>지금 알림</Button>}
                              {(r.status === "waiting" || r.status === "notified") && <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => confirm("이 대기를 끝낼까요?") && act(() => waitlistApi.adminClose(r.id), "대기를 끝냈어요")}>종료</Button>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
export default AdminWaitlistPage;
