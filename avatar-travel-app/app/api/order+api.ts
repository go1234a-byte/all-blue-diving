import { generateOrder } from '@/server/claude';
import { bad, readMenu, readPlace } from '@/server/validate';

/** POST /api/order  { place, menu, avatarName } → { lines: OrderLine[], source } */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { place?: unknown; menu?: unknown; avatarName?: unknown } | null;
  const place = readPlace(body?.place);
  const menu = readMenu(body?.menu);
  if (!place || !menu) return bad('place 와 menu 가 필요해요.');
  const name = typeof body?.avatarName === 'string' && body.avatarName.trim() ? body.avatarName.slice(0, 20) : '나무';
  return Response.json(await generateOrder(place, menu, name));
}
