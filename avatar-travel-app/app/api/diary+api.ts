import { generateDiary } from '@/server/claude';
import { bad, readMenu, readPlace } from '@/server/validate';

/** POST /api/diary  { place, menu } → { diary: DiaryResult, source } */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { place?: unknown; menu?: unknown } | null;
  const place = readPlace(body?.place);
  const menu = readMenu(body?.menu);
  if (!place || !menu) return bad('place 와 menu 가 필요해요.');
  return Response.json(await generateDiary(place, menu));
}
