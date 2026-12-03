const pad = (n: number) => String(n).padStart(2, '0');

/** 필름 날짜 스탬프: '26 11 12 */
export function filmStamp(d: Date = new Date()): string {
  return `'${pad(d.getFullYear() % 100)} ${pad(d.getMonth() + 1)} ${pad(d.getDate())}`;
}

export function ymd(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function hm(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** 'YYYY-MM-DD' + 'HH:MM' → Date (기기 시간대). 형식이 틀리면 null */
export function parseLocal(date: string, time: string): Date | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const tm = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!dm || !tm) return null;
  const d = new Date(Number(dm[1]), Number(dm[2]) - 1, Number(dm[3]), Number(tm[1]), Number(tm[2]));
  if (Number.isNaN(d.getTime()) || d.getMonth() !== Number(dm[2]) - 1) return null;
  if (Number(tm[1]) > 23 || Number(tm[2]) > 59) return null;
  return d;
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토'];
export function koDateTime(iso: string): string {
  const d = new Date(iso);
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]}) ${hm(d)}`;
}

export function untilText(iso: string, now = Date.now()): string {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return '출발했어요';
  const min = Math.floor(ms / 60000);
  if (min < 60) return `${min}분 뒤 출발`;
  const h = Math.floor(min / 60);
  if (h < 48) return `${h}시간 뒤 출발`;
  return `D-${Math.ceil(ms / 864e5)}`;
}

export const uid = (prefix = '') =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
