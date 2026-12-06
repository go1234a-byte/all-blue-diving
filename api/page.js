// ALL BLUE — 홈(/)·검색(/search)·가이드(/guide)의 첫 HTML에 크롤러가 읽을 본문을 넣어 주는 Vercel Function.
// 화면 동작은 그대로다(빌드된 index.html + 본문만 추가, React가 켜지면 본문이 교체된다).
import { notFoundHtml, readIndexHtml, sendHtml, supabaseRows, SITE_URL, injectHead } from "./_lib/seo.js";
import { DIVE_BASICS, DIVE_BASICS_NOTICE } from "./_lib/crawlData.js";
import { bestMonths, guideArticleHtml, guideHtml, homeHtml, injectBody, searchHtml, seasonDestHtml, seasonIndexable, seasonIndexHtml, seasonMonthHtml, seasonPath } from "./_lib/pageHtml.js";

const META = {
  home: { path: "/", title: "올블루 다이빙 투어 ALL BLUE - 국내·해외 스쿠버다이빙·프리다이빙·스킨스쿠버 투어 비교·예약", description: "올블루(ALL BLUE) 다이빙 투어 — 제주·필리핀·인도네시아·일본·몰디브 등 국내·해외 스쿠버다이빙(스킨스쿠버)·프리다이빙·체험다이빙 투어를 강사별로 한 곳에서 비교하고 예약하세요." },
  search: { path: "/search", title: "다이빙 투어 검색 | 올블루 ALL BLUE", description: "나라·월·활동(스쿠버/프리다이빙)별로 전 세계 다이빙 투어를 비교하고 바로 예약하세요." },
  guide: { path: "/guide", title: "스킨스쿠버 자격증 종류·오픈워터 기간·체험다이빙 차이 - 다이빙 기초 가이드 | 올블루 ALL BLUE", description: "스킨스쿠버(스쿠버다이빙) 자격증 종류와 순서, 오픈워터 자격증 기간, 체험다이빙과 펀다이빙의 차이, 다이빙 후 비행기·준비물까지 처음 다이빙하는 분을 위한 기초·안전 가이드." },
  // 약관 3종: 본문은 앱이 그린다. head만 바꿔서 홈의 canonical·제목을 물려받지 않게 한다
  // (그대로 두면 구글이 "홈의 대체 페이지"로 보고 색인에서 뺀다).
  terms: { path: "/terms", title: "이용약관 | 올블루 ALL BLUE", description: "올블루(ALL BLUE) 다이빙 투어 예약 서비스 이용약관입니다." },
  privacy: { path: "/privacy", title: "개인정보처리방침 | 올블루 ALL BLUE", description: "올블루(ALL BLUE)가 수집하는 개인정보와 이용·보관 방법을 안내합니다." },
  refund: { path: "/refund-policy", title: "환불 정책 | 올블루 ALL BLUE", description: "올블루(ALL BLUE) 다이빙 투어 예약의 취소·환불 기준을 안내합니다." },
};
const SEASON_COLS = "destination_id,month,dive_quality,water_temp_min,water_temp_max,visibility_min,visibility_max,headline,caution,confidence,data_source";

/** /when-to-dive 와 /when-to-dive/:cc/:slug — 크롤러용 head·본문. 목적지를 못 찾으면 null(404). */
async function seasonPage(slug, monthParam) {
  const dests = await supabaseRows("destinations?is_active=eq.true&select=id,slug,country_code,country_ko,name_ko&order=sort_order");
  if (monthParam) {
    const month = Number(monthParam);
    if (!Number.isInteger(month) || month < 1 || month > 12) return null;
    const rows = await supabaseRows(`season_calendar?select=${SEASON_COLS}`);
    return {
      meta: { path: `/when-to-dive/month/${month}`, title: `${month}월 다이빙하기 좋은 곳 - 수온·시야로 고른 추천 여행지 | 올블루 ALL BLUE`, description: `${month}월에 다이빙하기 좋은 국내·해외 여행지를 수온·시야·시즌 평가 순으로 모았어요. 세부·오키나와·몰디브 등 달마다 추천 바다를 확인하세요.` },
      body: seasonMonthHtml(dests, rows, month),
    };
  }
  if (!slug) {
    // ponytail: 시즌 표 전체(지금 852줄)를 한 번에 받는다. 1,000줄(서버 한도)을 넘으면 나눠 받기.
    const rows = await supabaseRows(`season_calendar?select=${SEASON_COLS}`);
    return {
      meta: { path: "/when-to-dive", title: "다이빙 시즌 캘린더 - 언제 갈까? | 올블루 ALL BLUE", description: `세부·오키나와·몰디브 등 다이빙 여행지 ${dests.length}곳의 달마다 수온·시야·추천 시기를 한눈에 비교하세요.` },
      body: seasonIndexHtml(dests, rows),
    };
  }
  const d = dests.find((x) => x.slug === slug);
  if (!d) return null;
  const rows = await supabaseRows(`season_calendar?destination_id=eq.${d.id}&select=${SEASON_COLS}`);
  const best = bestMonths(rows);
  return {
    meta: {
      path: seasonPath(d),
      title: `${d.name_ko} 다이빙 시즌·시기·수온 - 언제 갈까? | 올블루 ALL BLUE`,
      description: `${d.name_ko}(${d.country_ko}) 다이빙${best.length ? ` 추천 달은 ${best.map((m) => `${m}월`).join(", ")}` : ""}. 달마다 수온·시야와 출발하는 투어를 확인하세요.`,
      noindex: !seasonIndexable(rows),
    },
    body: seasonDestHtml(d, rows),
  };
}

const HEAD_ONLY = new Set(["terms", "privacy", "refund"]);

// 지난 투어·취소·정지·샘플은 뺀다(사이트맵과 같은 기준).
const OPEN_TOURS_QUERY =
  "tours?status=eq.open&cancelled_at=is.null&admin_status=is.null&title=not.ilike.*%28%EC%83%98%ED%94%8C*" +
  `&start_date=gte.${new Date().toISOString().slice(0, 10)}` +
  "&select=id,title,country,site,start_date,end_date,base_price&order=start_date.asc&limit=60";

export default async function handler(req, res) {
  const key = String(req.query.p ?? "");
  if (key === "season") {
    let html;
    try {
      html = readIndexHtml();
    } catch {
      res.status(500).send("index.html not found");
      return;
    }
    try {
      const page = await seasonPage(String(req.query.slug ?? ""), String(req.query.month ?? ""));
      if (!page) return sendHtml(res, notFoundHtml(html), 404);
      const { meta } = page;
      html = injectBody(injectHead(html, { title: meta.title, description: meta.description, url: `${SITE_URL}${meta.path}`, noindex: meta.noindex }), page.body);
    } catch (error) {
      console.error("[api/page] 시즌 본문 생성 실패, 기본 HTML로 응답:", error);
    }
    return sendHtml(res, html);
  }
  if (key === "guide" && req.query.id) {
    let html;
    try {
      html = readIndexHtml();
    } catch {
      res.status(500).send("index.html not found");
      return;
    }
    const a = DIVE_BASICS.find((x) => x.id === String(req.query.id));
    if (!a) return sendHtml(res, notFoundHtml(html), 404);
    html = injectHead(html, { title: `${a.seo.title} | 올블루 ALL BLUE`, description: a.seo.description, url: `${SITE_URL}/guide/${a.id}` });
    return sendHtml(res, injectBody(html, guideArticleHtml(a, DIVE_BASICS, DIVE_BASICS_NOTICE)));
  }
  const meta = META[key];
  let html;
  try {
    html = readIndexHtml();
  } catch {
    res.status(500).send("index.html not found");
    return;
  }
  if (!meta) {
    sendHtml(res, notFoundHtml(html), 404);
    return;
  }
  if (HEAD_ONLY.has(key)) {
    sendHtml(res, injectHead(html, { title: meta.title, description: meta.description, url: `${SITE_URL}${meta.path}` }));
    return;
  }
  try {
    let body;
    if (key === "guide") body = guideHtml(DIVE_BASICS, DIVE_BASICS_NOTICE);
    else {
      const tours = await supabaseRows(OPEN_TOURS_QUERY);
      body = key === "home" ? homeHtml(tours) : searchHtml(tours);
    }
    html = injectHead(html, { title: meta.title, description: meta.description, url: `${SITE_URL}${meta.path}` });
    html = injectBody(html, body);
  } catch (error) {
    // 조회 실패여도 기본 화면은 정상 응답 — 본문만 없다.
    console.error("[api/page] 본문 생성 실패, 기본 HTML로 응답:", error);
  }
  sendHtml(res, html);
}
