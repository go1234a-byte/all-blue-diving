/**
 * "처음이라면 읽어 보세요" — 다이빙 기초·안전 글. 홈 가로줄과 /guide 페이지가 같이 쓴다.
 * 출처가 있는 글은 출처를, 없는 일반 안내는 "올블루 편집"으로 표기한다.
 * 보험 글은 국내 약관 확인 전이라 보류(.planning/content-review/2026-11-08_검토요청.md).
 */
export interface DiveBasic {
  id: string;
  title: string;
  summary: string;
  body: string[];
  image: string;
  sources: { label: string; url: string }[];
  checkedAt: string;
  /** /guide/:id 검색 제목·설명 — 네이버 월 검색량 많은 말 기준(.planning/seo/2026-12-06_검색량.md). */
  seo: { title: string; description: string };
}

const CHECKED = "2026-11-08";

export const DIVE_BASICS: DiveBasic[] = [
  {
    id: "certification",
    title: "오픈워터와 어드밴스드, 무엇이 다른가요",
    summary: "자격증마다 내려갈 수 있는 수심과 참여할 수 있는 투어가 달라요.",
    body: [
      "PADI 기준 오픈워터(OW)는 최대 18m까지 다이빙하도록 교육받습니다. 교육 중 내려간 깊이가 그보다 얕았다면 그 깊이까지입니다.",
      "어드밴스드(AOW)를 마치면 30m까지 넓어집니다. 30m보다 깊은 다이빙은 딥 다이버 같은 별도 과정이 필요합니다.",
      "투어마다 요구하는 자격이 다르니 투어 상세의 \"필요 자격\"을 먼저 확인하세요. SSI 등 다른 교육 단체도 단계 구성이 비슷합니다.",
    ],
    image: "/landing/scuba1.webp",
    sources: [
      { label: "PADI 블로그 — 오픈워터와 어드밴스드의 수심", url: "https://blog.padi.com/how-deep-can-open-water-vs-advanced-divers-go/" },
      { label: "Wikipedia — Advanced Open Water Diver", url: "https://en.wikipedia.org/wiki/Advanced_Open_Water_Diver" },
    ],
    checkedAt: CHECKED,
    seo: { title: "오픈워터 어드밴스드 차이 — 스킨스쿠버 자격증 단계별 수심·조건", description: "오픈워터는 18m, 어드밴스드는 30m까지. 스쿠버다이빙(스킨스쿠버) 자격증 두 단계의 차이와 어떤 투어에 어떤 자격이 필요한지 정리했어요." },
  },
  {
    id: "flying",
    title: "다이빙 후 비행기는 언제 타나요",
    summary: "한 번 잠수했다면 최소 12시간, 여러 번·여러 날이면 최소 18시간 쉬기를 권해요.",
    body: [
      "DAN 권고(2002년 워크숍 합의)는 감압이 필요 없는 다이빙을 한 번 했다면 비행 전 최소 12시간, 하루 여러 번 또는 여러 날 다이빙했다면 최소 18시간 쉬는 것입니다.",
      "감압 다이빙을 했다면 18시간보다 충분히 더 쉬기를 권합니다. PADI는 가능하면 24시간을 권합니다.",
      "이 시간은 \"최소\"이고, 위험이 0이 되는 시간은 아닙니다. 귀국편 시간을 보고 마지막 다이빙 날짜를 정하세요.",
    ],
    image: "/landing/hero.webp",
    sources: [
      { label: "DAN — Guidelines for Flying After Diving", url: "https://dan.org/health-medicine/health-resource/health-safety-guidelines/guidelines-for-flying-after-diving/" },
      { label: "DAN 비행 워크숍 요약(PDF)", url: "https://dan.org/wp-content/uploads/2020/07/fad_proceedingsummary_final.pdf" },
    ],
    checkedAt: CHECKED,
    seo: { title: "다이빙 후 비행기 몇 시간 뒤에 타나요 — 스쿠버다이빙 비행 금지 시간", description: "스쿠버다이빙 뒤 비행기는 한 번 다이빙했다면 최소 12시간, 여러 번·여러 날이면 최소 18시간 쉬라는 DAN 권고와 PADI 기준을 정리했어요. 해외 다이빙 여행 일정 짤 때 확인하세요." },
  },
  {
    id: "freedive-buddy",
    title: "프리다이빙은 절대 혼자 하지 않기",
    summary: "한 명이 내려가면 한 명은 수면에서 지켜보는 것이 기본이에요.",
    body: [
      "프리다이빙의 첫째 원칙은 혼자 하지 않는 것입니다. AIDA 각국 지부와 교육 단체가 모두 이 원칙을 맨 앞에 둡니다.",
      "버디는 한 명이 내려가면 한 명은 수면에서 지켜보는 방식(원 업 원 다운)으로 번갈아 다이빙합니다. 버디는 구조 방법을 교육받은 사람이어야 합니다.",
      "얕은 바다나 수영장에서도 같은 원칙이 적용됩니다.",
    ],
    image: "/landing/descend.webp",
    sources: [
      { label: "AIDA Belgium — never dive alone", url: "https://old.aidabelgium.be/en/page/3/" },
      { label: "SSI — 프리다이빙의 위험과 대처", url: "https://www.divessi.com/en/blog/risks-of-freediving-9948.html" },
    ],
    checkedAt: CHECKED,
    seo: { title: "프리다이빙 혼자 하면 안 되는 이유 — 버디 시스템 안전 수칙", description: "프리다이빙은 반드시 버디와 함께. 한 명이 내려가면 한 명은 수면에서 지켜보는 방식과 프리다이빙 강습·체험 전에 알아 둘 안전 수칙을 정리했어요." },
  },
  {
    id: "packing",
    title: "첫 해외 투어 준비물",
    summary: "자격증 카드, 로그북, 마스크와 래시가드, 그리고 개인 약.",
    body: [
      "자격증 카드(또는 교육 단체 앱), 로그북, 마스크·스노클, 래시가드를 챙기세요.",
      "멀미약을 포함한 개인 약, 다이빙 보험 가입 내역, 수중 사진을 찍는다면 방수 케이스도 필요합니다.",
      "장비 대여 여부와 사이즈는 투어 상세의 \"포함 사항\"에서 확인하세요.",
    ],
    image: "/landing/coral.webp",
    sources: [],
    checkedAt: CHECKED,
    seo: { title: "다이빙 투어 준비물 — 해외 스쿠버·프리다이빙 여행 체크리스트", description: "해외 다이빙 투어 준비물 체크리스트. 자격증 카드·로그북, 마스크·스노클, 래시가드, 멀미약, 다이빙 보험까지 스쿠버다이빙·프리다이빙 여행 전에 챙길 것을 정리했어요." },
  },
  {
    id: "liveaboard-first",
    title: "리브어보드가 처음이라면",
    summary: "배에서 먹고 자며 하루 여러 번 다이빙해요. 참가 조건부터 확인하세요.",
    body: [
      "리브어보드는 배에서 먹고 자며 하루 여러 번 다이빙합니다. 횟수는 투어마다 다릅니다.",
      "멀미가 걱정되면 출발 전에 약을 준비하고, 참가 조건(최소 로그 수·자격)을 먼저 확인하세요.",
      "선상 일정은 날씨와 바다 상황에 따라 바뀔 수 있습니다.",
    ],
    image: "/landing/whale.webp",
    sources: [],
    checkedAt: CHECKED,
    seo: { title: "리브어보드란? — 다이빙 리브어보드 처음 갈 때 확인할 것", description: "리브어보드는 배에서 먹고 자며 하루 여러 번 다이빙하는 여행이에요. 처음 갈 때 확인할 참가 조건(최소 로그 수·자격)과 멀미 대비를 정리했어요." },
  },
  {
    id: "open-water-days",
    title: "오픈워터 자격증, 며칠 걸리고 어떻게 따나요",
    summary: "이론 → 수영장(제한수역) → 바다 실습 순서로, 보통 3~4일 걸려요.",
    body: [
      "PADI 오픈워터는 이론 공부(온라인 이러닝 또는 교실), 수영장 같은 제한수역 실습, 바다 실습 다이빙 4회로 이뤄지고 보통 3~4일 걸립니다.",
      "이론을 출발 전에 온라인으로 끝내 두면 현지에서는 실습만 하면 돼서 여행 일정이 짧아집니다.",
      "비용은 나라·지역·다이빙샵마다 크게 다르고 교재·장비 대여·보트 비용 포함 여부도 다르니, 투어 상세의 \"포함 사항\"을 꼭 비교하세요.",
    ],
    image: "/landing/coral.webp",
    sources: [{ label: "PADI — 스쿠버 다이버와 오픈워터 다이버의 차이", url: "https://www.padi.com/us/en/blog/whats-the-difference-between-scuba-diver-and-open-water-diver" }],
    checkedAt: "2026-12-06",
    seo: { title: "오픈워터 자격증 기간·과정 — 스킨스쿠버 자격증 며칠 걸리나요", description: "오픈워터 자격증은 보통 3~4일. 이론·수영장·바다 실습으로 이어지는 스쿠버다이빙(스킨스쿠버) 첫 자격증 과정과 해외에서 따는 방법을 정리했어요." },
  },
  {
    id: "discover-vs-fun",
    title: "체험 다이빙과 펀 다이빙, 무엇이 다른가요",
    summary: "체험은 자격증 없이 강사와 함께, 펀 다이빙은 자격증이 있는 다이버가 즐기는 다이빙이에요.",
    body: [
      "체험 다이빙(PADI 디스커버 스쿠버 다이빙)은 자격증 없이 할 수 있고, 최대 12m까지 강사가 처음부터 끝까지 곁에서 함께합니다.",
      "펀 다이빙은 오픈워터 이상 자격증이 있는 다이버가 가이드와 함께 즐기는 다이빙입니다. 자격에 따라 내려갈 수 있는 수심이 다릅니다.",
      "체험 다이빙에서 한 실습은 1년 안에 오픈워터 과정을 시작하면 이어서 인정받을 수 있으니, 체험 후 자격증을 생각한다면 강사에게 물어보세요.",
    ],
    image: "/landing/whale.webp",
    sources: [
      { label: "PADI — 디스커버 스쿠버 다이빙 자주 묻는 질문", url: "https://www.padi.com/us/en/blog/discover-scuba-diving-faqs" },
      { label: "PADI — 체험 다이빙에서 오픈워터로 이어가기", url: "https://www.padi.com/us/en/blog/how-to-progress-from-discover-scuba-diving-to-padi-open-water-diver" },
    ],
    checkedAt: "2026-12-06",
    seo: { title: "체험다이빙 펀다이빙 차이 — 자격증 없이 스쿠버다이빙 하는 법", description: "체험다이빙은 자격증 없이 최대 12m까지 강사와 함께, 펀다이빙은 오픈워터 이상 자격증이 있어야 해요. 두 다이빙의 차이와 체험 후 자격증으로 이어가는 법을 정리했어요." },
  },
  {
    id: "cert-levels",
    title: "스쿠버다이빙 자격증 종류와 순서",
    summary: "체험 → 오픈워터 → 어드밴스드 → 레스큐 → 다이브마스터 순서로 올라가요.",
    body: [
      "처음엔 체험 다이빙이나 오픈워터(최대 18m)로 시작합니다. 다음 단계인 어드밴스드를 마치면 30m까지 넓어집니다.",
      "그 위로 응급 상황 대처를 배우는 레스큐, 다른 다이버를 이끄는 다이브마스터, 가르칠 수 있는 강사 과정이 있습니다.",
      "PADI·SSI 등 교육 단체마다 이름은 조금 달라도 단계 구성은 비슷하고, 대부분의 투어는 서로의 자격증을 인정합니다. 투어 상세의 \"필요 자격\"을 확인하세요.",
    ],
    image: "/landing/coral.webp",
    sources: [{ label: "PADI 블로그 — 오픈워터와 어드밴스드의 수심", url: "https://blog.padi.com/how-deep-can-open-water-vs-advanced-divers-go/" }],
    checkedAt: "2026-12-06",
    seo: { title: "스킨스쿠버 자격증 종류와 순서 — 오픈워터·어드밴스드·레스큐·다이브마스터", description: "스쿠버다이빙(스킨스쿠버) 자격증 종류: 체험 → 오픈워터 → 어드밴스드 → 레스큐 → 다이브마스터. PADI·SSI 단계와 수심 기준을 정리했어요." },
  },
];

export const DIVE_BASICS_NOTICE = "일반 안내이며 의료·안전 판단을 대신하지 않습니다. 개인 상황은 강사·의사와 상의하세요.";
