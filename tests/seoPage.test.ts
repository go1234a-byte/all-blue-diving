import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-expect-error — JS 모듈
import { guideArticleHtml, guideHtml, homeHtml, injectBody, tourBodyHtml, tourListHtml } from "../api/_lib/pageHtml.js";

const tour = (over = {}) => ({ id: "a1", title: "세부 투어", country: "필리핀", site: "세부", start_date: "2027-01-04", end_date: "2027-01-07", base_price: 1000000, ...over });

test("본문 주입: 빈 #root 안에만 넣고 나머지 HTML은 그대로", () => {
  const out = injectBody('<body><div id="root"></div><script></script></body>', "<h1>x</h1>");
  assert.match(out, /<div id="root"><main[^>]*><h1>x<\/h1><\/main><\/div><script>/);
});

test("투어 목록: 샘플은 빼고, 표시 가격은 수수료 10% 포함, 제목은 이스케이프", () => {
  const html = tourListHtml([tour(), tour({ id: "s", title: "예시 (샘플) 투어" }), tour({ id: "x", title: '<script>alert(1)</script>' })]);
  assert.ok(!html.includes("샘플"));
  assert.ok(html.includes("1,100,000원~"));
  assert.ok(!html.includes("<script>"));
  assert.ok(html.includes("&lt;script&gt;"));
});

test("가이드 글 하나: 검색어 제목이 h1, 다른 글 링크, 자기 글은 링크 없음", () => {
  const a = { id: "c", title: "자격", summary: "요약", body: ["본문"], sources: [], checkedAt: "2026-12-06", seo: { title: "스킨스쿠버 자격증", description: "d" } };
  const b = { id: "f", title: "비행", summary: "s", body: [], sources: [], checkedAt: "2026-12-06", seo: { title: "비행 시간", description: "d" } };
  const html = guideArticleHtml(a, [a, b], "안내");
  assert.ok(html.includes("<h1>스킨스쿠버 자격증</h1>"));
  assert.ok(html.includes('href="https://allbluedive.com/guide/f"'));
  assert.ok(!html.includes('href="https://allbluedive.com/guide/c"'));
});

test("투어가 없으면 지역 안내·시즌 캘린더로 안내", () => {
  assert.match(homeHtml([]), /곧 올라옵니다/);
  assert.ok(homeHtml([]).includes("/dive"));
  assert.ok(homeHtml([]).includes("/when-to-dive"));
});

test("가이드: 제목·출처 링크·확인일이 들어간다", () => {
  const html = guideHtml([{ id: "c", title: "자격", summary: "요약", body: ["본문"], sources: [{ label: "PADI", url: "https://padi.com/" }], checkedAt: "2026-11-08" }], "안내");
  assert.ok(html.includes('<h2><a href="https://allbluedive.com/guide/c">자격</a></h2>') && html.includes("https://padi.com/") && html.includes("2026-11-08"));
});

test("투어 상세 본문: 제목·장소·날짜·설명", () => {
  const html = tourBodyHtml(tour(), "설명입니다");
  assert.ok(html.includes("<h1>세부 투어</h1>") && html.includes("세부, 필리핀") && html.includes("설명입니다"));
});

test("약관 3종: 홈 canonical·제목을 물려받지 않고 자기 주소·제목을 쓴다", async () => {
  const fs = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ab-seo-"));
  fs.mkdirSync(path.join(dir, "dist"));
  fs.writeFileSync(
    path.join(dir, "dist", "index.html"),
    '<head><title>홈</title><meta name="description" content="d" /><link rel="canonical" href="https://allbluedive.com/" /></head><body><div id="root"></div></body>',
  );
  const cwd = process.cwd();
  process.chdir(dir);
  try {
    // @ts-expect-error — JS 모듈
    const { default: handler } = await import("../api/page.js");
    for (const [p, pathName, title] of [["terms", "/terms", "이용약관"], ["privacy", "/privacy", "개인정보처리방침"], ["refund", "/refund-policy", "환불 정책"]]) {
      let sent = "";
      let code = 0;
      const res = { setHeader() {}, status(c: number) { code = c; return this; }, send(b: string) { sent = b; } };
      await handler({ query: { p } }, res);
      assert.equal(code, 200);
      assert.ok(sent.includes(`<link rel="canonical" href="https://allbluedive.com${pathName}" />`), p);
      assert.ok(sent.includes(`<title>${title} | 올블루 ALL BLUE</title>`), p);
    }
  } finally {
    process.chdir(cwd);
  }
});

// @ts-expect-error — JS 모듈
import { bestMonths, seasonDestHtml, seasonIndexable, seasonIndexHtml } from "../api/_lib/pageHtml.js";
const srow = (month: number, q: number, over = {}) => ({ destination_id: "d1", month, dive_quality: q, water_temp_min: 27, water_temp_max: 29, visibility_min: 10, visibility_max: 30, headline: "좋은 달", caution: null, confidence: "OFFICIAL", data_source: "NOAA", ...over });
const dest = { id: "d1", slug: "cebu", country_code: "PH", country_ko: "필리핀", name_ko: "세부" };

test("시즌: 추천 달은 최고점 달(최대 3개), 전부 같으면 없음", () => {
  assert.deepEqual(bestMonths([srow(3, 5), srow(1, 4), srow(5, 5)]), [3, 5]);
  assert.deepEqual(bestMonths([srow(1, 4), srow(2, 4)]), []);
});

test("시즌: 전부 공식 관측일 때만 검색에 연다", () => {
  assert.equal(seasonIndexable([srow(1, 4), srow(2, 5)]), true);
  assert.equal(seasonIndexable([srow(1, 4), srow(2, 5, { confidence: "ROUGH" })]), false);
  assert.equal(seasonIndexable([]), false);
});

test("시즌 본문: 목록 링크·목적지 표·출처", () => {
  assert.ok(seasonIndexHtml([dest], [srow(1, 5), srow(2, 3)]).includes("https://allbluedive.com/when-to-dive/ph/cebu"));
  const html = seasonDestHtml(dest, [srow(2, 3), srow(1, 5, { headline: "<b>x</b>" })]);
  assert.ok(html.includes("<h1>세부 다이빙, 언제 갈까?</h1>") && html.includes("27~29°C") && html.includes("추천 달: 1월") && html.includes("NOAA"));
  assert.ok(!html.includes("<b>x</b>"));
});

test("월별: 공식 수온·'좋음' 이상만, 평가 순", async () => {
  const { seasonMonthHtml } = await import("../api/_lib/pageHtml.js");
  const dests = [
    { id: "a", slug: "a", country_code: "PH", country_ko: "필리핀", name_ko: "에이" },
    { id: "b", slug: "b", country_code: "JP", country_ko: "일본", name_ko: "비이" },
    { id: "c", slug: "c", country_code: "JP", country_ko: "일본", name_ko: "씨이" },
  ];
  const rows = [
    { destination_id: "a", month: 12, dive_quality: 4, confidence: "OFFICIAL", water_temp_min: 27, water_temp_max: 28 },
    { destination_id: "b", month: 12, dive_quality: 5, confidence: "OFFICIAL", water_temp_min: 22, water_temp_max: 23 },
    { destination_id: "c", month: 12, dive_quality: 5, confidence: "ROUGH" },
  ];
  const html = seasonMonthHtml(dests, rows, 12);
  assert.ok(html.includes("12월 다이빙하기 좋은 곳"));
  assert.ok(html.indexOf("비이") < html.indexOf("에이"));
  assert.ok(!html.includes("씨이"));
});
