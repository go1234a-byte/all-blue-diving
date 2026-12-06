// ALL BLUE — /sitemap.xml을 실제 XML로 반환하는 Vercel Serverless Function.
//
// 이 프로젝트는 SSR이 없는 순수 SPA(Vite)라 vercel.json의 catch-all rewrite가
// /sitemap.xml 요청까지 index.html(SPA 폴백)로 돌려버려서, 검색엔진이 사이트맵을
// text/html로 받아 파싱에 실패하는 상태였다. api/og/tour/[id].js와 동일하게 Supabase
// REST를 anon key로 직접 호출해 공개 투어/강사 목록을 모아 실제 XML로 응답한다.

import fs from "fs";
import path from "path";
import { DIVE_BASICS } from "./_lib/crawlData.js";

const SUPABASE_URL = "https://fffslvvligcpadkcyzvo.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZmZnNsdnZsaWdjcGFka2N5enZvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ0ODExNDQsImV4cCI6MjEwMDA1NzE0NH0.Z0jo-JkL35Bxw9B4W4xlTG-1EkNRXyToqm0OyLHKzQI";

const BASE_URL = "https://allbluedive.com";

// 다이빙 포인트 가이드(/dive/**)는 빌드 때 scripts/prerender-dive.mjs가 만든 목록을 읽는다.
// 콘텐츠 검수 전(DIVE_GUIDE_INDEXABLE=false)엔 indexable:false라 사이트맵에 넣지 않는다.
function divePaths() {
  try {
    const file = path.join(process.cwd(), "dist", "dive", "manifest.json");
    const manifest = JSON.parse(fs.readFileSync(file, "utf-8"));
    return manifest.indexable ? manifest.paths : [];
  } catch {
    return [];
  }
}

const STATIC_ROUTES = [
  { path: "/", priority: "1.0" },
  { path: "/search", priority: "0.8" },
  { path: "/guide", priority: "0.7" },
  { path: "/terms", priority: "0.2" },
  { path: "/privacy", priority: "0.2" },
  { path: "/refund-policy", priority: "0.2" },
];

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
  });
  if (!res.ok) return [];
  return res.json();
}

function escapeXml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function urlEntry(loc, { lastmod, priority } = {}) {
  return [
    "  <url>",
    `    <loc>${escapeXml(loc)}</loc>`,
    lastmod ? `    <lastmod>${new Date(lastmod).toISOString()}</lastmod>` : "",
    priority ? `    <priority>${priority}</priority>` : "",
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

export default async function handler(req, res) {
  // 취소되거나(cancelled_at) 관리자가 정지/보류(admin_status)한 투어는 검색 노출에서
  // 이미 제외되는 것과 동일한 기준으로 사이트맵에서도 뺀다.
  const [tours, instructors, dests, season] = await Promise.all([
    fetchJson(
      `${SUPABASE_URL}/rest/v1/tours?cancelled_at=is.null&admin_status=is.null&title=not.ilike.*%28%EC%83%98%ED%94%8C*&select=id,created_at`,
    ),
    fetchJson(
      // 이름에 "(샘플"이 든 시연용 강사는 투어와 같은 기준으로 뺀다.
      `${SUPABASE_URL}/rest/v1/instructors?verified_status=eq.true&name=not.ilike.*%28%EC%83%98%ED%94%8C*&select=id,created_at`,
    ),
    fetchJson(`${SUPABASE_URL}/rest/v1/destinations?is_active=eq.true&select=id,slug,country_code&order=sort_order`),
    fetchJson(`${SUPABASE_URL}/rest/v1/season_calendar?select=destination_id,confidence`),
  ]);
  // 시즌 캘린더: 수온이 전부 공식 관측인 목적지만(api/_lib/pageHtml.js seasonIndexable 과 같은 기준)
  const seasonDests = dests.filter((d) => {
    const rows = season.filter((r) => r.destination_id === d.id);
    return rows.length > 0 && rows.every((r) => r.confidence === "OFFICIAL");
  });

  const entries = [
    ...STATIC_ROUTES.map((r) => urlEntry(`${BASE_URL}${r.path}`, { priority: r.priority })),
    ...tours.map((t) =>
      // 투어 테이블엔 수정 시각 컬럼이 없어 created_at을 lastmod로 쓰면 "내용이 바뀌어도
      // 날짜는 그대로"가 된다 — 구글은 부정확한 lastmod를 신뢰하지 않게 되므로 아예 뺀다.
      urlEntry(`${BASE_URL}/tour/${t.id}`, { priority: "0.9" }),
    ),
    ...instructors.map((i) =>
      urlEntry(`${BASE_URL}/instructor/${i.id}/profile`, { priority: "0.6" }),
    ),
    ...DIVE_BASICS.map((a) => urlEntry(`${BASE_URL}/guide/${a.id}`, { priority: "0.6" })),
    urlEntry(`${BASE_URL}/when-to-dive`, { priority: "0.8" }),
    ...Array.from({ length: 12 }, (_, i) => urlEntry(`${BASE_URL}/when-to-dive/month/${i + 1}`, { priority: "0.7" })),
    ...seasonDests.map((d) => urlEntry(`${BASE_URL}/when-to-dive/${String(d.country_code).toLowerCase()}/${d.slug}`, { priority: "0.7" })),
    ...divePaths().map((p) => urlEntry(`${BASE_URL}${p}`, { priority: p === "/dive" ? "0.8" : "0.7" })),
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join("\n")}
</urlset>
`;

  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
  res.status(200).send(xml);
}
