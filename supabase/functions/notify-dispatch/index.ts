// ALL BLUE — 1분마다 데이터베이스 예약 작업(pg_cron)이 부른다.
// 1) waitlist_tick(): 대기 만료·홀드 만료·D-3 마감·리마인더·자리 매칭·항공편 D-30 확인
// 2) notification_outbox 의 대기 중인 알림을 앱 푸시 + 이메일로 보낸다(send-push / send-email 재사용).
// 누가 불러도 하는 일은 "쌓인 알림 보내기"뿐이라 로그인 검사 없이 연다(verify_jwt=false).
import { createClient } from "npm:@supabase/supabase-js@2";

const URL_ = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const SITE = "https://allbluedive.com";

async function callFn(name: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(`${URL_}/functions/v1/${name}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (res.ok) return { ok: true };
    return { ok: false, error: `${name} ${res.status} ${(await res.text()).slice(0, 120)}` };
  } catch (e) {
    return { ok: false, error: `${name} ${String(e).slice(0, 120)}` };
  }
}

Deno.serve(async () => {
  const db = createClient(URL_, SERVICE);
  const tick = await db.rpc("waitlist_tick");

  const { data: rows } = await db
    .from("notification_outbox")
    .select("id, profile_id, kind, event_key, title, body, url, waitlist_id, attempts")
    .eq("status", "pending")
    .order("created_at")
    .limit(40);

  let sent = 0, failed = 0, skipped = 0;
  for (const n of rows ?? []) {
    // 자리 알림은 보내기 직전에 상태를 다시 본다 — 이미 확정·취소됐으면 보내지 않는다.
    if (n.waitlist_id && (n.event_key.startsWith("release:") || n.event_key.startsWith("reminder:") || n.event_key.startsWith("manual:"))) {
      const { data: w } = await db.from("waitlists").select("status").eq("id", n.waitlist_id).maybeSingle();
      if (!w || w.status !== "notified") {
        await db.from("notification_outbox").update({ status: "skipped", sent_at: new Date().toISOString() }).eq("id", n.id);
        skipped++;
        continue;
      }
    }
    const link = n.url ? `${SITE}${n.url}` : SITE;
    const [push, mail] = await Promise.all([
      callFn("send-push", { profileId: n.profile_id, title: n.title, body: n.body, url: n.url ?? "/" }),
      callFn("send-email", { profileId: n.profile_id, subject: n.title, body: `${n.body}\n\n${link}` }),
    ]);
    const ok = push.ok || mail.ok;
    const attempts = (n.attempts ?? 0) + 1;
    await db.from("notification_outbox").update(
      ok
        ? { status: "sent", sent_at: new Date().toISOString(), attempts, last_error: push.ok && mail.ok ? null : (push.error ?? mail.error) }
        : { status: attempts >= 3 ? "failed" : "pending", attempts, last_error: push.error ?? mail.error },
    ).eq("id", n.id);
    if (ok) sent++; else failed++;
  }

  return new Response(JSON.stringify({ tick: tick.data ?? tick.error?.message, sent, failed, skipped }), {
    headers: { "Content-Type": "application/json" },
  });
});
