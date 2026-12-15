import type { CertificationLevel, ScubaCertLevel, FreedivingCertLevel, ViolationType } from "@/types";
import { CHAT_ENABLED } from "@/lib/features";

export const COUNTRIES_SITES: Record<string, string[]> = {
  "필리핀": ["모알보알", "세부", "아닐라오"],
  "인도네시아": ["발리", "코모도", "라자암팟"],
  "대한민국": ["제주도", "울릉도"],
  "팔라우": ["코로르"],
  "이집트": ["다합", "허가다"],
  "태국": ["코타오", "푸켓"],
  "몰디브": ["말레 아톨"],
};

export const SCUBA_CERT_LABELS: Record<ScubaCertLevel, string> = {
  ow: "OW",
  aow: "AOW",
  rescue: "Rescue",
  master: "Master",
  inst: "Inst",
};

// PADI/AIDA/SSI/CMAS/RAID 등 단체별로 명칭이 제각각이라, 단체 무관 공통 레벨
// 명칭(입문/초급/중급/상급/최고레벨)으로 통일해 투어 등록 시 헷갈리지 않게 한다.
export const FREEDIVING_CERT_LABELS: Record<FreedivingCertLevel, string> = {
  basic: "입문",
  level1: "초급",
  level2: "중급",
  level3: "상급",
  inst: "최고 레벨",
};

export const CERTIFICATION_LABELS: Record<CertificationLevel, string> = {
  ...SCUBA_CERT_LABELS,
  ...FREEDIVING_CERT_LABELS,
};

export const VIOLATION_TYPES_ADMIN: ViolationType[] = [
  "노쇼 (No-Show)",
  "안전수칙 위반",
  "허위 정보 게재",
  "부적절한 언행",
  "정산 지연",
  "장비 미점검",
];

export const MONTH_LABELS = [
  "1월", "2월", "3월", "4월", "5월", "6월",
  "7월", "8월", "9월", "10월", "11월", "12월",
];

export const ROOM_LEGAL_NOTICE =
  "⚠️ 안내: 본 룸 배정은 사전 매칭 결과이며, 현지 리조트 및 숙소 상황에 따라 현장에서 배정이 변동되거나 바뀔 수 있습니다.";

export const TOUR_INCLUSIONS = [
  "숙박",
  "조식 / 중식 / 석식",
  "보트 이용",
  "인증 강사 가이드",
  CHAT_ENABLED ? "그룹채팅 이용" : "투어 공지·일정 안내",
  "플랫폼 고객지원",
  "공항 픽업 / 샌딩 (해당 투어에 한함)",
];

export const TOUR_EXCLUSIONS = [
  "왕복 항공권",
  "여행자 보험",
  "개인 장비 렌탈",
  "나이트록스(선택사항)",
  "추가 다이빙 비용",
  "관광 옵션",
  "주류 및 음료",
  "개인 경비",
  "개인 팁",
];

/** 투어 특징 태그 프리셋 — 투어 카드/상세에 배지로 노출되는 다이빙 테마/특징. 강사가 직접 입력도 가능. */
export const TOUR_TAG_OPTIONS = [
  "마크로다이빙",
  "조류다이빙",
  "난파선다이빙",
  "동굴다이빙",
  "야간다이빙",
  "드리프트다이빙",
  "상어다이빙",
  "만타레이",
  "사진촬영",
  "초보환영",
] as const;

/** 강사 프로필 - 전문 분야 태그 프리셋 (강사 브랜드 페이지에 배지 형태로 노출). */
export const INSTRUCTOR_SPECIALTY_OPTIONS = [
  "고래상어",
  "난파선",
  "수중사진",
  "상어다이빙",
  "나이트다이빙",
  "프리다이빙",
  "거북이",
  "리브어보드",
] as const;

/** 강사 프로필 - 사용 가능 언어 프리셋. */
export const INSTRUCTOR_LANGUAGE_OPTIONS = ["한국어", "영어", "일본어", "중국어", "스페인어"] as const;

/** 강사 투어 개설 시 기본으로 제공되는 표준 유료 옵션 (지역별 가격 상이, 강사가 직접 설정) */
export const STANDARD_TOUR_OPTION_DEFS = [
  { name: "싱글차지 (Single Room Charge)", defaultPrice: 150000 },
  { name: "나이트록스 (Nitrox)", defaultPrice: 30000 },
  { name: "풀 장비 렌탈 (Full Gear Rental)", defaultPrice: 50000 },
];
