import { useEffect, useState } from "react";
import { Copy, ExternalLink, PlaneLanding, PlaneTakeoff } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { flightApi } from "@/lib/featureApi";
import { AIRLINES, AIRPORTS, dayShift, formatLocal, pickupAt, searchLinks, searchQuery, type TourFlight } from "@/lib/flights";
import { TourFlightInfoCard } from "@/components/tour/TourFlightInfoCard";
import type { TourFlightInfo } from "@/types";

/** 투어 상세 — 강사가 타는 항공편. 줄이 없으면 예전 자유 입력 카드를 그대로 보여준다. */
export function TourFlightsBlock({ tourId, fallback }: { tourId: string; fallback?: TourFlightInfo }) {
  const [flights, setFlights] = useState<TourFlight[] | null>(null);
  const { toast } = useToast();
  useEffect(() => { flightApi.forTour(tourId).then(setFlights).catch(() => setFlights([])); }, [tourId]);

  if (flights === null) return null;
  if (flights.length === 0) return <TourFlightInfoCard flightInfo={fallback} />;

  const pickup = pickupAt(flights);
  const copy = (f: TourFlight) => navigator.clipboard?.writeText(searchQuery(f)).then(() => toast({ title: "항공편 정보를 복사했어요" }));

  return (
    <div className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h3 className="text-sm font-semibold text-foreground">강사와 같은 비행기 타기</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          항공권은 각자 구매합니다. 올블루는 항공권을 팔지 않으며, 아래 링크는 같은 편을 찾기 쉽게 연결만 해 드려요. 가격·좌석은 각 사이트에서 확인하세요.
        </p>
      </div>
      {flights.map((f) => {
        const shift = dayShift(f);
        const Icon = f.direction === "OUTBOUND" ? PlaneTakeoff : PlaneLanding;
        return (
          <div key={f.id} className="space-y-2 rounded-lg bg-secondary/40 p-3">
            <div className="flex items-center gap-2">
              <Icon className="h-4 w-4 text-primary" />
              <span className="text-xs font-semibold text-primary">{f.direction === "OUTBOUND" ? "가는 편" : "오는 편"}</span>
              <span className="text-sm font-semibold">{AIRLINES[f.airline_code]?.ko ?? f.airline_name ?? f.airline_code} {f.flight_no}</span>
              {f.status === "CHANGED" && <Badge variant="outline" className="border-warning text-warning-foreground">시간 변경됨</Badge>}
              {f.status === "CANCELLED" && <Badge variant="destructive">결항·취소</Badge>}
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <p className="text-xs text-muted-foreground">{AIRPORTS[f.dep_airport]?.ko ?? f.dep_airport} {f.dep_airport}{f.terminal_dep ? ` · ${f.terminal_dep}` : ""}</p>
                <p className="font-medium">{formatLocal(f.dep_at, f.dep_tz)} 출발</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{AIRPORTS[f.arr_airport]?.ko ?? f.arr_airport} {f.arr_airport}{f.terminal_arr ? ` · ${f.terminal_arr}` : ""}</p>
                <p className="font-medium">{formatLocal(f.arr_at, f.arr_tz)} 도착{shift > 0 && <span className="ml-1 text-xs text-warning-foreground">+{shift}일</span>}</p>
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">모두 그 공항의 현지 시각이에요.</p>
            {f.note && <p className="text-xs text-muted-foreground">{f.note}</p>}
            {f.status !== "CANCELLED" && (
              <div className="flex flex-wrap gap-1.5">
                {searchLinks(f).map((l) => (
                  <Button key={l.label} asChild size="sm" variant="outline" className="h-8 text-xs">
                    <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}<ExternalLink className="ml-1 h-3 w-3" /></a>
                  </Button>
                ))}
                <Button size="sm" variant="ghost" className="h-8 text-xs" onClick={() => copy(f)}><Copy className="mr-1 h-3 w-3" />편명 복사</Button>
              </div>
            )}
          </div>
        );
      })}
      {pickup && (
        <p className="rounded-lg bg-primary/10 p-3 text-sm">
          공항 픽업 <b>{formatLocal(pickup.iso, pickup.tz)}</b> · {AIRPORTS[pickup.airport]?.ko ?? pickup.airport} 공항 (현지 시각, 같은 편이 아니면 강사에게 따로 알려주세요)
        </p>
      )}
    </div>
  );
}
