import { generateMenus } from '@/server/claude';
import { bad, readPlace } from '@/server/validate';

/** POST /api/menu  { place } → { menus: MenuItem[3], source } */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { place?: unknown } | null;
  const place = readPlace(body?.place);
  if (!place) return bad('place 가 필요해요.');
  return Response.json(await generateMenus(place));
}
