// ALL BLUE — 큰 검색어("프리다이빙" 월 8,860, "스쿠버다이빙" 4,500, "스킨스쿠버" 3,780) 모음 페이지.
// 새 사실은 넣지 않는다: 정의는 PADI 자료, 나머지는 이미 확인된 기초 가이드·지역 안내로 잇는다.
// 화면(ActivityHubPage.tsx)과 빌드 후 정적 HTML(scripts/prerender-dive.mjs)이 같이 쓴다 — 상대 경로만.
import { DIVE_BASICS } from "../content/diveBasics";
import type { DivePoint } from "../content/divePointGuide";
import { allDivePoints, divePointPath, divePointShortName, formatMonthRanges, isDivePointIndexable, isLiveaboardPoint, recommendedMonths } from "./divePointSeo";

export type HubId = "freediving" | "scuba";

export interface ActivityHub {
  id: HubId;
  path: string;
  title: string;
  description: string;
  heading: string;
  intro: string[];
  source: { label: string; url: string };
  guideIds: string[];
  regionsHeading: string;
  regions: (p: DivePoint) => boolean;
  searchLabel: string;
}

const PADI_FAQ = { label: "PADI — 프리다이빙 FAQ(스노클링·스킨다이빙·프리다이빙 차이)", url: "https://www.padi.com/us/en/help/freediving-faq" };
const shown = (p: DivePoint) => !p.special && isDivePointIndexable(p);

export const ACTIVITY_HUBS: Record<HubId, ActivityHub> = {
  freediving: {
    id: "freediving",
    path: "/freediving",
    title: "프리다이빙 — 자격증·체험·안전 수칙·추천 여행지 모음 (보홀·세부·제주)",
    description: "프리다이빙 처음이라면: 버디 안전 수칙, 체험과 자격증, 다이빙 후 비행, 보홀·세부·오키나와·제주 등 프리다이빙 여행지 시즌까지 한곳에 모았어요.",
    heading: "프리다이빙 — 처음부터 여행까지",
    intro: [
      "프리다이빙은 공기통 없이 숨을 참고 물속에 들어가는 다이빙이에요. 스노클링이 수면에 떠서 보는 것이라면, 프리다이빙은 호흡법과 잠수 기술을 배워 더 깊이, 더 오래 내려가요.",
      "배울 때는 수영장에서 숨 참기·잠영을 익히고, 바다에서 줄을 따라 내려가는 연습을 해요. 어떤 레벨이든 혼자 하지 않는 것이 첫째 원칙이에요.",
    ],
    source: PADI_FAQ,
    guideIds: ["freedive-buddy", "packing", "flying"],
    regionsHeading: "프리다이빙 여행지 — 시즌·수온 안내",
    regions: (p) => shown(p) && !isLiveaboardPoint(p),
    searchLabel: "프리다이빙 투어 찾아보기",
  },
  scuba: {
    id: "scuba",
    path: "/scuba",
    title: "스쿠버다이빙(스킨스쿠버) — 자격증 종류·오픈워터·체험다이빙·추천 여행지 모음",
    description: "스쿠버다이빙(스킨스쿠버) 처음이라면: 체험다이빙과 펀다이빙 차이, 오픈워터 자격증 기간, 자격증 종류와 순서, 리브어보드, 국내외 다이빙 여행지 시즌까지 한곳에 모았어요.",
    heading: "스쿠버다이빙(스킨스쿠버) — 처음부터 여행까지",
    intro: [
      "스쿠버다이빙은 공기통을 메고 물속에서 숨을 쉬며 하는 다이빙이에요. 한국에서는 흔히 \"스킨스쿠버\"라고도 불러요.",
      "자격증 없이 강사와 함께하는 체험다이빙으로 시작할 수 있고, 첫 자격증인 오픈워터를 따면 최대 18m까지 다이빙할 수 있어요.",
    ],
    source: PADI_FAQ,
    guideIds: ["discover-vs-fun", "open-water-days", "cert-levels", "certification", "liveaboard-first", "flying", "packing"],
    regionsHeading: "스쿠버다이빙 여행지 — 시즌·수온 안내",
    regions: shown,
    searchLabel: "스쿠버다이빙 투어 찾아보기",
  },
};

export function hubGuides(hub: ActivityHub) {
  return hub.guideIds.map((id) => DIVE_BASICS.find((g) => g.id === id)).filter((g): g is (typeof DIVE_BASICS)[number] => Boolean(g));
}

export function hubRegions(hub: ActivityHub) {
  // 한국에서 가까운 나라부터(제목의 "보홀·세부·제주"가 목록 위에 오게), 같은 나라 안에선 원래 순서.
  const near = (p: DivePoint) => {
    const i = NEAR_FIRST.findIndex((c) => p.region.startsWith(c));
    return i < 0 ? NEAR_FIRST.length : i;
  };
  return allDivePoints()
    .filter(hub.regions)
    .sort((a, b) => near(a) - near(b))
    .map((p) => ({ name: divePointShortName(p), region: p.region, path: divePointPath(p.id), months: formatMonthRanges(recommendedMonths(p.id)) }));
}

const NEAR_FIRST = ["필리핀", "대한민국", "일본", "대만", "베트남", "인도네시아", "태국", "말레이시아"];

export const hubSearchPath = (hub: ActivityHub) => `/search?activities=${hub.id}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 크롤러용 정적 본문 — 지역 안내 페이지와 같은 dv- 스타일. */
export function hubStaticHtml(hub: ActivityHub): string {
  const guides = hubGuides(hub)
    .map((g) => `<li><b><a href="/guide/${esc(g.id)}">${esc(g.seo.title)}</a></b><span class="dv-d">${esc(g.summary)}</span></li>`)
    .join("");
  const regions = hubRegions(hub)
    .map((r) => `<li><a href="${esc(r.path)}">${esc(r.region)}</a>${r.months ? ` · 추천 ${esc(r.months)}` : ""}</li>`)
    .join("");
  return `<div class="dv"><main class="dv-wrap">
<section class="dv-sec"><h1>${esc(hub.heading)}</h1>${hub.intro.map((p) => `<p class="dv-p">${esc(p)}</p>`).join("")}<p class="dv-disclaimer">출처: <a href="${esc(hub.source.url)}" rel="noopener nofollow">${esc(hub.source.label)}</a></p></section>
<section class="dv-sec"><h2>처음이라면 읽어 보세요</h2><ol class="dv-points">${guides}</ol></section>
<section class="dv-sec"><h2>${esc(hub.regionsHeading)}</h2><ul>${regions}</ul></section>
<section class="dv-sec"><a class="dv-cta" href="${esc(hubSearchPath(hub))}">${esc(hub.searchLabel)} →</a></section>
</main></div>`;
}
