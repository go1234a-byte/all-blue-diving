// 크롤러가 JS 실행 없이 읽을 본문(h1·글·링크)을 만든다. React가 켜지면 #root 안의 이 내용은 통째로 교체된다.
// 순수 함수만 둔다(테스트: tests/seoPage.test.ts).
import { escapeHtml, SITE_URL } from "./seo.js";

const STYLE =
  "max-width:720px;margin:0 auto;padding:24px 16px;font-family:Pretendard,-apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;color:#14263A;line-height:1.6";

const won = (n) => `${Number(n).toLocaleString("ko-KR")}원`;
const PLATFORM_FEE_RATE = 0.1; // src/lib/pricing.ts의 applyPlatformFee와 같은 계산
const displayPrice = (base) => base + Math.round(base * PLATFORM_FEE_RATE);
const dateOnly = (iso) => String(iso ?? "").slice(0, 10);

/** index.html의 빈 #root 안에 본문을 넣는다. */
export function injectBody(html, innerHtml) {
  return html.replace('<div id="root"></div>', `<div id="root"><main style="${STYLE}">${innerHtml}</main></div>`);
}

/** 샘플(시연용) 투어는 검색 노출용 목록에 넣지 않는다. src/lib/sampleContent.ts와 같은 기준. */
export const isSampleTitle = (title) => String(title ?? "").includes("(샘플");

export function tourListHtml(tours) {
  const rows = tours
    .filter((t) => !isSampleTitle(t.title))
    .map(
      (t) =>
        `<li><a href="${SITE_URL}/tour/${escapeHtml(t.id)}">${escapeHtml(t.title)}</a> — ${escapeHtml(t.country)} · ${escapeHtml(t.site)}, ${escapeHtml(dateOnly(t.start_date))} ~ ${escapeHtml(dateOnly(t.end_date))}, ${won(displayPrice(t.base_price))}~</li>`,
    );
  return rows.length ? `<ul>${rows.join("")}</ul>` : `<p>지금 모집 중인 투어는 곧 올라옵니다. 그동안 <a href="${SITE_URL}/dive">지역별 다이빙 안내</a>와 <a href="${SITE_URL}/when-to-dive">언제 어디로 갈지 보는 시즌 캘린더</a>를 둘러보세요.</p>`;
}

export function homeHtml(tours) {
  return `<h1>올블루(ALL BLUE) 다이빙 투어 — 국내·해외 스쿠버·프리다이빙 투어 비교·예약</h1>
<p>자격과 경력을 검증한 강사의 스쿠버다이빙·프리다이빙·리브어보드 투어를 한 곳에서 비교하고 예약하는 다이빙 투어 플랫폼입니다.</p>
<h2>모집 중인 다이빙 투어</h2>${tourListHtml(tours)}
<p><a href="${SITE_URL}/search">전체 투어 검색</a> · <a href="${SITE_URL}/guide">다이빙 기초·안전 가이드</a></p>`;
}

export function searchHtml(tours) {
  return `<h1>다이빙 투어 검색</h1>
<p>나라·월·종류(스쿠버/프리다이빙)별로 모집 중인 다이빙 투어를 비교하세요.</p>${tourListHtml(tours)}`;
}

export function guideHtml(articles, notice) {
  const items = articles
    .map((a) => {
      const sources = a.sources.length
        ? `<p>출처: ${a.sources.map((s) => `<a href="${escapeHtml(s.url)}" rel="noopener nofollow">${escapeHtml(s.label)}</a>`).join(", ")} (확인일 ${escapeHtml(a.checkedAt)})</p>`
        : `<p>올블루 편집 (확인일 ${escapeHtml(a.checkedAt)})</p>`;
      return `<article><h2><a href="${SITE_URL}/guide/${escapeHtml(a.id)}">${escapeHtml(a.title)}</a></h2><p>${escapeHtml(a.summary)}</p>${a.body.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}${sources}</article>`;
    })
    .join("");
  return `<h1>다이빙 기초·안전 가이드</h1><p>${escapeHtml(notice)}</p><p><a href="${SITE_URL}/scuba">스쿠버다이빙(스킨스쿠버) 모아 보기</a> · <a href="${SITE_URL}/freediving">프리다이빙 모아 보기</a></p>${items}`;
}

/** /guide/:id — 글 하나. 큰 제목은 검색어 제목(seo.title)의 앞부분, 아래에 다른 글 링크. */
export function guideArticleHtml(article, all, notice) {
  const a = article;
  const sources = a.sources.length
    ? `<p>출처: ${a.sources.map((s) => `<a href="${escapeHtml(s.url)}" rel="noopener nofollow">${escapeHtml(s.label)}</a>`).join(", ")} (확인일 ${escapeHtml(a.checkedAt)})</p>`
    : `<p>올블루 편집 (확인일 ${escapeHtml(a.checkedAt)})</p>`;
  const others = all
    .filter((x) => x.id !== a.id)
    .map((x) => `<li><a href="${SITE_URL}/guide/${escapeHtml(x.id)}">${escapeHtml(x.title)}</a></li>`)
    .join("");
  return `<article><h1>${escapeHtml(a.title)}</h1><p>${escapeHtml(a.summary)}</p>${a.body.map((p) => `<p>${escapeHtml(p)}</p>`).join("")}${sources}<p>${escapeHtml(notice)}</p></article><h2>다른 다이빙 기초 가이드</h2><ul>${others}</ul><p><a href="${SITE_URL}/search">다이빙 투어 찾아보기</a></p>`;
}

export function tourBodyHtml(tour, description) {
  const place = [tour.site, tour.country].filter(Boolean).join(", ");
  return `<h1>${escapeHtml(tour.title)}</h1>
<p>${escapeHtml(place)} · ${escapeHtml(dateOnly(tour.start_date))} ~ ${escapeHtml(dateOnly(tour.end_date))}${typeof tour.base_price === "number" ? ` · ${won(displayPrice(tour.base_price))}~` : ""}</p>
${description ? `<p>${escapeHtml(description)}</p>` : ""}
<p><a href="${SITE_URL}/search">다른 다이빙 투어 보기</a></p>`;
}

// ── 시즌 캘린더(/when-to-dive) ─────────────────────────────
const QUALITY = ["", "비추천", "아쉬움", "괜찮음", "좋음", "최고"]; // src/lib/featureApi.ts QUALITY_LABEL 과 같다
const span = (a, b, u) => (a == null && b == null ? "-" : a === b || b == null ? `${a}${u}` : a == null ? `${b}${u}` : `${a}~${b}${u}`);
export const seasonPath = (d) => `/when-to-dive/${String(d.country_code).toLowerCase()}/${d.slug}`;
/** 수온이 전부 위성 공식 관측인 목적지만 검색에 연다("대략" 자료는 숨김). */
export const seasonIndexable = (rows) => rows.length > 0 && rows.every((r) => r.confidence === "OFFICIAL");

/** 가장 좋은 달(최대 3개). 모든 달 점수가 같으면 의미가 없어 빈 목록 — 화면(WhenToDiveDestination)과 같은 규칙. */
export function bestMonths(rows) {
  const rated = rows.filter((r) => r.dive_quality).sort((a, b) => a.month - b.month);
  const top = Math.max(0, ...rated.map((r) => r.dive_quality));
  return rated.some((r) => r.dive_quality < top) ? rated.filter((r) => r.dive_quality === top).slice(0, 3).map((r) => r.month) : [];
}

export function seasonIndexHtml(dests, rows) {
  const byCountry = new Map();
  for (const d of dests) byCountry.set(d.country_ko, [...(byCountry.get(d.country_ko) ?? []), d]);
  const items = [...byCountry]
    .map(([country, list]) => `<h2>${escapeHtml(country)}</h2><ul>${list
      .map((d) => {
        const best = bestMonths(rows.filter((r) => r.destination_id === d.id));
        return `<li><a href="${SITE_URL}${seasonPath(d)}">${escapeHtml(d.name_ko)}</a>${best.length ? ` · 추천 ${best.map((m) => `${m}월`).join(", ")}` : ""}</li>`;
      })
      .join("")}</ul>`)
    .join("");
  return `<h1>언제 갈까? 다이빙 시즌 캘린더</h1>
<p>다이빙 여행지 ${dests.length}곳의 달마다 수온·시야·추천 시기를 모았어요. 수온은 NOAA 위성 관측 10년 평균이에요.</p>
<p>달별 추천: ${Array.from({ length: 12 }, (_, i) => `<a href="${SITE_URL}/when-to-dive/month/${i + 1}">${i + 1}월 다이빙하기 좋은 곳</a>`).join(" · ")}</p>${items}`;
}

export function seasonDestHtml(d, rows) {
  const sorted = [...rows].sort((a, b) => a.month - b.month);
  const best = bestMonths(sorted);
  const tr = sorted
    .map((r) => `<tr><td>${r.month}월</td><td>${QUALITY[r.dive_quality ?? 0] || "-"}</td><td>${span(r.water_temp_min, r.water_temp_max, "°C")}</td><td>${span(r.visibility_min, r.visibility_max, "m")}</td><td>${escapeHtml(r.headline ?? "")}${r.caution ? ` · 주의: ${escapeHtml(r.caution)}` : ""}</td></tr>`)
    .join("");
  const source = sorted.find((r) => r.data_source)?.data_source;
  return `<h1>${escapeHtml(d.name_ko)} 다이빙, 언제 갈까?</h1>
<p>${escapeHtml(d.country_ko)}${best.length ? ` · 추천 달: ${best.map((m) => `${m}월`).join(", ")}` : ""}</p>
<table><thead><tr><th>달</th><th>평가</th><th>수온</th><th>시야</th><th>한 줄</th></tr></thead><tbody>${tr}</tbody></table>
${source ? `<p>자료: ${escapeHtml(source)}. 위성 수온은 수면 기준이라 물속은 1~3°C 낮을 수 있어요.</p>` : ""}
<p><a href="${SITE_URL}/when-to-dive">다른 여행지 시즌 보기</a> · <a href="${SITE_URL}/search">다이빙 투어 찾기</a></p>`;
}

/** /when-to-dive/month/:m — 그 달 평가 '좋음'(4) 이상, 수온 공식 관측 목적지만. */
export function seasonMonthHtml(dests, rows, month) {
  const items = dests
    .filter((d) => seasonIndexable(rows.filter((r) => r.destination_id === d.id)))
    .map((d) => ({ d, r: rows.find((x) => x.destination_id === d.id && x.month === month) }))
    .filter((x) => (x.r?.dive_quality ?? 0) >= 4)
    .sort((a, b) => b.r.dive_quality - a.r.dive_quality)
    .map(({ d, r }) => `<li><a href="${SITE_URL}${seasonPath(d)}">${escapeHtml(d.name_ko)}</a> — ${escapeHtml(d.country_ko)} · ${QUALITY[r.dive_quality]} · 수온 ${span(r.water_temp_min, r.water_temp_max, "°C")} · 시야 ${span(r.visibility_min, r.visibility_max, "m")}${r.headline ? ` · ${escapeHtml(r.headline)}` : ""}</li>`);
  const nav = Array.from({ length: 12 }, (_, i) => `<a href="${SITE_URL}/when-to-dive/month/${i + 1}">${i + 1}월</a>`).join(" · ");
  return `<h1>${month}월 다이빙하기 좋은 곳</h1>
<p>수온·시야 기준으로 ${month}월 평가가 '좋음' 이상인 국내·해외 다이빙 여행지 ${items.length}곳이에요. 수온은 NOAA 위성 관측 10년 평균이에요.</p>
<ul>${items.join("")}</ul>
<p>다른 달: ${nav}</p>
<p><a href="${SITE_URL}/when-to-dive">전체 시즌 캘린더</a> · <a href="${SITE_URL}/search">다이빙 투어 찾기</a></p>`;
}
