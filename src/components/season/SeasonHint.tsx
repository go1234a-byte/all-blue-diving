import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Waves } from "lucide-react";
import { loadSeason, matchDestination, QUALITY_LABEL, type Destination, type SeasonRow } from "@/lib/featureApi";

/** 투어 상세 — "이 시기 세부는?" 한 줄. 목적지·월 데이터가 없으면 아무것도 안 그린다. */
export function SeasonHint({ text, startDate }: { text: string; startDate: string }) {
  const [hit, setHit] = useState<{ d: Destination; r: SeasonRow } | null>(null);
  const month = Number(startDate.slice(5, 7));
  useEffect(() => {
    loadSeason().then(({ dests, rows }) => {
      const d = matchDestination(dests, text);
      const r = d && rows.find((x) => x.destination_id === d.id && x.month === month);
      setHit(d && r ? { d, r } : null);
    }).catch(() => setHit(null));
  }, [text, month]);
  if (!hit) return null;
  return (
    <Link to={`/when-to-dive/${hit.d.country_code.toLowerCase()}/${hit.d.slug}`} className="col-span-2 flex items-center gap-2 text-xs text-primary underline-offset-2 hover:underline">
      <Waves className="h-4 w-4 shrink-0" />
      이 시기 {hit.d.name_ko}는? {month}월 {hit.r.dive_quality ? QUALITY_LABEL[hit.r.dive_quality] : ""}{hit.r.headline ? ` · ${hit.r.headline}` : ""}
    </Link>
  );
}
