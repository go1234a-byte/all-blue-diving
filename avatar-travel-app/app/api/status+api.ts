import { claudeEnabled } from '@/server/claude';
import { portoneLive } from '@/server/portone';

/** GET /api/status → 서버에 설정된 연동 상태 (키 값은 돌려주지 않음) */
export function GET() {
  return Response.json({ claude: claudeEnabled(), portone: portoneLive() });
}
