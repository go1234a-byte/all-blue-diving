/**
 * 홈 첫 화면 슬라이드. 지금은 광고가 아니라 올블루 기능 소개(투어·시즌·다이빙 포인트·강사 신청)만 넣는다.
 * 토스페이먼츠 심사(2026-12-14): 광고 게재 모집("광고 문의하기")은 입점 불가 항목이라 사이트에서 뺐다.
 * 가격·할인·효과 같은 사실 주장은 넣지 않는다. 실제 광고를 넣게 되면 `ad: true` 로 "광고" 표기를 켠다.
 */
export interface HomeAd {
  id: string;
  photo: string;
  /** 사진 초점(object-position). 폰/데스크톱 첫 화면에서 잘리는 방향을 고른다. */
  position: string;
  category: string;
  headline: string;
  sub: string;
  cta: string;
  href: string;
  /** 실제 광고일 때만 true — 화면에 "광고" 표기가 붙는다. */
  ad?: boolean;
}

export const HOME_ADS: HomeAd[] = [
  {
    id: "tours",
    photo: "/landing/descend.webp",
    position: "35% 40%",
    category: "다이빙 투어",
    headline: "강사와 함께 떠나는 다음 바다",
    sub: "모집 중인 투어의 일정·포함 내역·환불 규정을 한눈에 비교해 보세요.",
    cta: "모집 중인 투어 보기",
    href: "/search",
  },
  {
    id: "season",
    photo: "/landing/whale.webp",
    position: "50% 45%",
    category: "시즌 캘린더",
    headline: "언제 가면 좋은지 먼저 확인하세요",
    sub: "다이빙 여행지별로 가기 좋은 달을 정리해 두었어요.",
    cta: "시즌 캘린더 보기",
    href: "/when-to-dive",
  },
  {
    id: "dive",
    photo: "/landing/turtle.webp",
    position: "50% 50%",
    category: "다이빙 포인트",
    headline: "가고 싶은 바다를 미리 알아보세요",
    sub: "포인트별 수심·볼거리·난이도를 모아 두었어요.",
    cta: "다이빙 포인트 보기",
    href: "/dive",
  },
  {
    id: "instructor",
    photo: "/landing/boat.webp",
    position: "50% 55%",
    category: "강사 모집",
    headline: "직접 투어를 여는 강사님을 찾아요",
    sub: "사업자등록증을 갖춘 강사님은 올블루에서 투어를 열 수 있어요.",
    cta: "강사 신청하기",
    href: "/instructor-application",
  },
];
