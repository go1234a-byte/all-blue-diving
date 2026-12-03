import { useEffect, useState } from "react";

/** 남은 시간 "29:58" — 지나면 "00:00" */
export function useCountdown(until: string | null | undefined): string {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = until ? Math.max(0, Date.parse(until) - now) : 0;
  const m = Math.floor(ms / 60000), s = Math.floor((ms % 60000) / 1000);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}
