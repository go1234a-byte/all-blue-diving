// ALL BLUE — 도메인 타입 정의 (프론트엔드 목업 데이터 기반)

export type UserRole = "public" | "diver" | "instructor" | "admin";

export type ActivityType = "scuba" | "freediving" | "liveaboard";

export type ScubaCertLevel = "ow" | "aow" | "rescue" | "master" | "inst";

export type FreedivingCertLevel = "basic" | "level1" | "level2" | "level3" | "inst";

export type CertificationLevel = ScubaCertLevel | FreedivingCertLevel;

export type ProfileStatus = "active" | "warned" | "suspended";

export type Gender = "male" | "female";

export interface Profile {
  id: string;
  role: "diver" | "instructor" | "admin";
  name: string;
  phone: string;
  gender: Gender;
  status: ProfileStatus;
  createdAt: string;
  /** 마이페이지에서 본인이 직접 등록하는 프로필 사진 (공개 URL). */
  avatarUrl?: string;
  /** 마이페이지에서 본인이 직접 작성하는 자기소개. */
  bio?: string;
  snoring?: boolean;
  smoking?: boolean;
  birthDate?: string; // 생년월일(YYYY-MM-DD), 나이 계산용
  // 다이버 가입 시 추가 정보 (안전/책임 목적)
  cCardAgency?: string; // 자격증 발급 기관 (PADI/SSI 등)
  cCardNumber?: string; // 자격증 번호
  // 자격증 실물 사진 실제 저장 경로 (instructor-documents 비공개 버킷 재사용, 서명된 URL 발급용).
  // 예전에는 자격증 정보가 텍스트(발급기관/번호)로만 있어 관리자가 진위를 확인할 방법이 없었다.
  cCardPhotoPath?: string;
  logCount?: number; // 누적 다이빙 로그 수
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  insuranceInfo?: string; // 선택 — 여행자/다이빙 보험 정보(보험사·증권번호 등)
  // 강사 가입 시 제출하는 정산 계좌 정보 + 신분증 사본. 예전에는 DB엔 저장됐지만
  // 프론트 타입에 없어서 관리자/본인 어디에도 노출되지 않았다.
  bankName?: string;
  accountHolder?: string;
  accountNumber?: string;
  bankbookFileName?: string; // 통장 사본 원본 파일명 (표시용)
  bankbookPath?: string; // 통장 사본 실제 저장 경로 (instructor-documents 비공개 버킷, 서명된 URL 발급용)
  idDocumentPath?: string; // 신분증 사본 실제 저장 경로 (instructor-documents 비공개 버킷, 서명된 URL 발급용)
}

export interface InstructorProfile {
  id: string;
  profileId: string;
  createdAt: string; // 가입(인증 신청) 시각 - 관리자 강사관리 기간 필터/최신순 정렬에 사용
  name: string;
  /** 이름 앞에 붙는 영어 이름·별명 (예: ALEX). 선택. */
  nickname?: string;
  avatarUrl?: string;
  agency?: string; // 다이빙협회 소속 (예: PADI, SSI, CMAS 등)
  level?: string; // 자격 레벨 (예: Divemaster, OWSI, MSDT, Course Director 등)
  licenseFileNames: string[];
  licenseFilePaths?: string[]; // 자격증 서류 실제 저장 경로들 (instructor-documents 비공개 버킷, 서명된 URL 발급용)
  insuranceFilePaths?: string[]; // 배상책임보험 증서(선택) 저장 경로들
  // 관리자가 통장 사본의 예금주·계좌와 신분증 이름을 대조한 기록. 승인의 필수 조건이다.
  bankVerifiedAt?: string;
  bankVerifiedBy?: string;
  // 이미 인증된 강사가 마이페이지에서 신분증/자격증/통장사본 등을 재제출했지만 관리자가
  // 아직 재확인하지 않은 상태. true면 관리자 강사 승인 큐에 다시 노출되고, 승인 큐의
  // 버튼 라벨이 "인증승인" 대신 "수정요청"으로 바뀐다.
  documentsPendingReview?: boolean;
  signatureDataUrl?: string;
  verified: boolean;
  verifiedAt?: string;
  verifiedBy?: string;
  rejectedAt?: string; // 관리자가 인증 신청을 반려한 시각 (있으면 대기열에서 제외)
  rejectionReason?: string; // 반려 사유 (강사 본인에게 알림으로 전달됨)
  pledgeSigned: boolean;
  pledgeSignedAt?: string;
  pledgeVersion?: string;
  /** 가입(전자서약) 시 본인이 신고한 사업자 유형. 정산 시 원천징수(3.3%) 적용 여부를 결정한다. */
  businessType?: InstructorBusinessType;
  businessLicenseFileName?: string; // 사업자등록증 원본 파일명 (표시용)
  businessLicensePath?: string; // 사업자등록증 실제 저장 경로 (instructor-documents 비공개 버킷, 서명된 URL 발급용)
  totalLogs: number;
  experienceYears: number;
  completionRate: number; // 0-100
  rating: number; // 0-5
  penaltyCount: number;
  penaltyReason?: string; // 가장 최근 패널티 부여 사유 (강사 프로필에 함께 노출)
  bio: string;
  languages?: string[]; // 사용 언어 (공개 프로필 표시용)
  specialtyTags?: string[]; // 전문 분야 태그 (예: 고래상어, 난파선 등) - 강사 브랜드 페이지에 배지로 노출
  teachingPhilosophy?: string; // 교육 철학
  favoriteDiving?: string; // 좋아하는 다이빙
  snsInstagram?: string;
  snsYoutube?: string;
  snsFacebook?: string;
  snsBlog?: string;
  snsHomepage?: string;
}

export interface DiveCenter {
  instructorId: string;
  name: string;
  address: string;
  operatingHours: string;
  photos: string[];
}

export const CENTER_FEATURE_OPTIONS = [
  "전용 보트",
  "하우스리프",
  "온수 샤워",
  "장비 세척장",
  "카메라 전용 테이블",
  "무료 WIFI",
  "장비 렌탈",
  "Nitrox 가능",
  "레스토랑",
  "숙소 도보 이동",
  "공항 픽업",
  "해양보호구역",
] as const;

/** 투어가 반드시 연결되는 이용센터(다이브샵) 정보. */
export interface Center {
  id: string;
  name: string;
  country?: string;
  address: string;
  googleMap?: string;
  homepage?: string;
  instagram?: string;
  phone?: string; // 관리자만 확인 가능
  features: string[];
  status: "pending" | "approved" | "rejected"; // 관리자 승인 상태 (기본값 pending)
  rejectionReason?: string;
  createdAt: string;
}

export interface TourOption {
  id: string;
  name: string;
  price: number;
  isActive: boolean;
}

export interface SelectedOption {
  name: string;
  price: number;
}

/** 투어 일자별 일정 한 항목 (참가자 대시보드 [일정] 탭에서 사용). */
export interface TourItineraryDay {
  dayNumber: number;
  title: string; // 예: "1일차 - 입도 및 오리엔테이션"
  briefing?: string;
  diving?: string;
  meals?: string;
  freeTime?: string;
}

// 투어 그룹채팅 내 정산 가계부 — 강사만 편집, 다이버는 읽기 전용.
export interface SettlementExpense {
  label: string;
  amount: number;
}
export interface SettlementDayEntry {
  dayNumber: number;
  participantIds: string[]; // 그 날 참여한 참가자(다이버) id 목록 — 1/n 분모
  expenses: SettlementExpense[];
}
export interface TourSettlement {
  tourId: string;
  entries: SettlementDayEntry[];
  instructorSettledAt?: string; // 설정되면 강사 편집 잠금 + 다이버 확인 단계로 진입
  updatedAt: string;
}
export interface SettlementConfirmation {
  tourId: string;
  diverId: string;
  confirmedAt: string;
}

export interface Tour {
  id: string;
  instructorId: string;
  centerId?: string;
  createdAt: string; // ISO datetime, 최신순 정렬에 사용
  title: string;
  country: string;
  site: string;
  activityTypes: ActivityType[];
  /** 리브어보드 등 참가 조건으로 요구하는 최소 보유 로그 수 (없으면 조건 없음). */
  minLogCount?: number;
  /** 투어 특징 태그 (예: 마크로다이빙, 조류다이빙). 프리셋 선택 또는 강사 직접 입력. */
  tags?: string[];
  certificationLevel: CertificationLevel;
  mainImageUrl: string;
  galleryUrls: string[];
  startDate: string; // ISO date
  endDate: string; // ISO date
  recruitmentDeadline: string; // ISO date
  basePrice: number;
  waterTempC: number;
  visibilityM: number;
  rating: number;
  maxParticipants: number;
  minParticipants: number; // 최소 진행 인원
  /** 전화/현장 접수 등 앱을 거치지 않은 참가자를 위해 관리자가 수동으로 더한 인원수.
   * 화면에 보이는 "현재인원"은 항상 실제 확정예약 합계 + 이 값이다. 관리자만 조정 가능. */
  manualParticipantCount: number;
  underMinPolicy: UnderMinParticipantsPolicy; // 최소 인원 미달 시 처리 방침 (강사가 출발 30일 전 결정 시점에 선택한 값)
  autoCloseProcessed: boolean; // 자동 마감/최소인원 평가 로직 중복 실행 방지 플래그
  underMinDecisionPending: boolean; // 출발 30일 전 최소 인원 미달로 강사의 진행/취소 결정이 필요한 상태
  status: "open" | "closed";
  description: string;
  inclusions: string[];
  exclusions: string[];
  prepNotes: string;
  customOptions: TourOption[];
  isConfirmed: boolean; // 출발 확정 여부 (미확정 시 전액 환불 규정 적용)
  /** 강사가 이 투어를 1:1 전담 케어로 진행하는지 여부. 투어 생성/수정 시 강사가 직접 선택하며,
   * 참일 때만 투어 상세 하이라이트에 "OO 강사 1:1 케어"가 노출된다. */
  oneOnOneCare: boolean;
  pledgeSignerName?: string;
  pledgeAgreedAt?: string;
  pledgeSignatureDataUrl?: string;
  instructorNotice?: string; // 참가자 대시보드/그룹채팅 상단에 고정되는 강사 공지
  itineraryDays?: TourItineraryDay[]; // 참가자 대시보드 [일정] 탭
  meetingPoint: string; // 집합 장소 (투어 생성 시 필수 입력)
  meetingTime: string; // 집합 시간 (투어 생성 시 필수 입력)
  /** 관리자가 투어를 검토 후 정지(즉시 예약 차단, 검색 노출 제거)하거나 보류(임시 비공개)한 상태. 없으면 정상. */
  adminStatus?: "suspended" | "held";
  /** 실제로 취소된 시각. 강사 자진 취소/최소인원 미달 취소/관리자 강제 정지 3곳에서만 채워진다.
   * status가 "closed"인 것만으로는 "정상적으로 모집만 마감"과 "취소"를 구분할 수 없어서 필요하다. */
  cancelledAt?: string;
  /** 항공편 정보 (강사가 투어 등록 시 선택 입력). 투어 상세 화면에 강사 프로필 바로 아래 노출된다. */
  flightInfo?: TourFlightInfo;
  /** 아래 3개는 강사가 선택 입력하는 안내. 비어 있으면 상세에 보이지 않는다. */
  divePlan?: string; // 다이빙 횟수·포인트 결정 방식
  pickupInfo?: string; // 픽업·이동 안내
  onsiteCostNotes?: string; // 현장 지불·팁 안내
}

/** 항공편 한 편(가는 편 또는 오는 편)의 공항·시간 정보. 모두 자유 입력 텍스트(선택 사항). */
export interface TourFlightSegment {
  airport?: string; // 출발 공항/장소
  departureTime?: string; // 출발 일시
  arrivalTime?: string; // 도착 일시
}

/** 투어의 가는 편 / 오는 편 항공편 정보. */
export interface TourFlightInfo {
  outbound?: TourFlightSegment; // 가는 편
  inbound?: TourFlightSegment; // 오는 편
}

export const UNDER_MIN_PARTICIPANTS_POLICIES = ["proceed", "cancel"] as const;
export type UnderMinParticipantsPolicy = (typeof UNDER_MIN_PARTICIPANTS_POLICIES)[number];

export const UNDER_MIN_POLICY_LABELS: Record<UnderMinParticipantsPolicy, string> = {
  proceed: "그대로 진행",
  cancel: "투어 취소 (전액 환불)",
};

/** 자동 모집 마감 기준: 투어 출발일 이 일수 전. */
export const RECRUITMENT_AUTO_CLOSE_DAYS_BEFORE_START = 30;

/**
 * 투어 생성 직후 유예 시간 (시간 단위) — 이 시간 동안은 출발일이 자동마감 기준일(출발 30일 전)을
 * 이미 지난 상태로 생성됐더라도 자동마감 평가 대상에서 제외한다. 그렇지 않으면 출발일이 30일
 * 이내로 임박한 근시일 투어를 강사가 새로 만드는 즉시 예약 0건으로 "최소 인원 미달" 처리되어
 * 생성하자마자 홈/검색 목록에서 사라지는 문제가 있었다 (batch — 신규 투어 미노출 버그 수정).
 */
export const RECRUITMENT_AUTO_CLOSE_GRACE_PERIOD_HOURS = 24;

export type PaymentMethod = "card" | "kakaopay" | "naverpay" | "tosspay" | "applepay";

export interface Invoice {
  basePrice: number;
  optionsCost: number;
  selectedOptions: SelectedOption[];
  platformFee: number;
  totalDue: number;
  onSiteBalance: number;
  couponCode?: string;
  discountAmount?: number;
}

export type CouponDiscountType = "percent" | "fixed";

/** 관리자가 발급하는 할인 쿠폰. 결제 금액에서만 차감되며 강사 정산 원금에는 영향을 주지 않는다. */
export interface Coupon {
  id: string;
  code: string; // 대문자로 정규화해 저장
  discountType: CouponDiscountType;
  discountValue: number; // percent: 1-100, fixed: 원 단위
  minPurchase: number; // 이 금액(소계) 이상일 때만 사용 가능
  maxDiscount?: number; // percent 타입일 때 할인 상한액(선택)
  expiresAt?: string; // ISO date, 미설정 시 무기한
  usageLimit?: number; // 총 사용 가능 횟수, 미설정 시 무제한
  usedCount: number;
  active: boolean;
  createdAt: string;
}

export interface Settlement {
  basePrice: number;
  firstAmount: number; // 80%
  secondAmount: number; // 20%
}

export type DepositStatus = "pending" | "paid";

export type BookingStatus = "confirmed" | "cancelled" | "cancel_pending_review";

/** 예약 인원 2명 이상일 때, 본인 외 동반자 1명당 룸 배정용 정보. */
export interface CompanionInfo {
  /** 동반자 이름 (선택 입력, 비어 있으면 "동반자 N" 형태로 자동 채워짐). */
  name: string;
  gender?: Gender;
  snoring?: boolean;
  smoking?: boolean;
  drinking?: boolean;
  roomNote?: string;
  /** 동반자 개인의 방 배정 번호 (companions는 jsonb라 컬럼 추가 없이 바로 저장 가능). */
  roomNo?: string;
}

export interface Booking {
  id: string;
  tourId: string;
  diverId: string;
  diverName: string;
  basePrice: number;
  optionsCost: number;
  selectedOptions: SelectedOption[];
  platformFee: number;
  totalPaid: number;
  onSiteBalance: number;
  couponCode?: string;
  discountAmount?: number;
  paymentMethod: PaymentMethod;
  gender: Gender;
  snoring: boolean;
  smoking: boolean;
  drinking: boolean;
  roomNote?: string; // 룸 배정 참고사항 직접 입력 (예: "코골이 심함, 조용한 방 희망")
  roomNo?: string;
  depositStatus: DepositStatus;
  status: BookingStatus;
  createdAt: string;
  cancelReason?: string;
  refundRate?: number; // 0-1
  refundAmount?: number;
  cancelRequestedAt?: string;
  evidenceFileNames?: string[];
  flightInfo?: string; // 참가자 대시보드 [더보기] — 본인 항공편 정보 (본인/강사만 확인)
  passportInfo?: string; // 참가자 대시보드 [더보기] — 여권 정보(만료일 등, 본인/강사만 확인)
  /** 이 예약 1건으로 결제/확정된 인원 수 (본인 포함). 기존 예약은 모두 1명으로 취급한다. */
  participantCount: number;
  /** 2명 이상 예약 시 본인 외 동반자 이름을 자유 텍스트로 기록 (선택).
   * companions가 있으면 그 이름들을 쉼표로 이어붙인 값이 자동으로 들어간다 — 참가자 목록 등
   * 기존 화면에서 간단히 표시할 때 쓰고, 각 동반자별 성별/코골이/흡연/음주 등 상세 정보는
   * companions 배열을 사용한다. */
  companionNames?: string;
  /** 본인 외 동반자별 상세 참가자 정보 (룸 배정용). 길이는 participantCount - 1과 같다. */
  companions?: CompanionInfo[];
}

export const CANCEL_REASONS = [
  "단순 변심",
  "일정 변경",
  "강사·투어사 사정",
  "의료·천재지변 등 불가피한 사유",
  "기타",
] as const;

export type CancelReason = (typeof CANCEL_REASONS)[number];

export const VIOLATION_TYPES = [
  "노쇼 (No-Show)",
  "안전수칙 위반",
  "허위 정보 게재",
  "부적절한 언행",
  "정산 지연",
  "장비 미점검",
] as const;

export type ViolationType = (typeof VIOLATION_TYPES)[number];

export interface Penalty {
  id: string;
  instructorId: string;
  violationType: ViolationType;
  description: string;
  voided?: boolean; // 관리자가 오적용으로 판단해 정정(취소)한 이력인지
  createdAt: string;
}

export type PayoutStatus = "scheduled" | "held" | "released" | "cancelled";

/** 강사 가입 시 선택하는 사업자 유형. 프리랜서(사업자 없음)는 지급 시 3.3% 원천징수 대상. */
export type InstructorBusinessType = "individual" | "corporation" | "freelancer";

export interface Payout {
  id: string;
  instructorId: string;
  bookingId: string;
  firstAmount: number; // 1차 정산 (80%, 원천징수 전 총액)
  secondAmount: number; // 2차 정산 (20%, 원천징수 전 총액)
  status: PayoutStatus;
  /** 원천징수세율 (프리랜서 3.3% = 0.033, 그 외 0). 지급 시점 기준으로 고정 저장됨. */
  withholdingTaxRate?: number;
  /** 원천징수세액 = round((firstAmount + secondAmount) * withholdingTaxRate) */
  withholdingTaxAmount?: number;
  /** 실지급액 = firstAmount + secondAmount - withholdingTaxAmount */
  netPayoutAmount?: number;
  /** 지급 시점 기준 강사의 사업자 유형 스냅샷 (미입력 강사는 null). */
  businessTypeAtPayout?: InstructorBusinessType | null;
}

export type ReportStatus = "pending" | "resolved";

export interface Report {
  id: string;
  targetType: "instructor" | "diver";
  targetId: string;
  targetName: string;
  violationType: ViolationType;
  description: string;
  status: ReportStatus;
  createdAt: string;
}

export interface ReviewCategoryRatings {
  instructorKindness: number;
  instructorExpertise: number;
  instructorSafety: number;
  centerFacility: number;
  centerCleanliness: number;
  centerLocation: number;
  tourSatisfaction: number;
  tourSchedule: number;
  tourValue: number;
}

/** "public": 모두에게 공개, "instructor_only": 담당 강사/관리자에게만 공개. */
export type ReviewVisibility = "public" | "instructor_only";

export interface Review {
  id: string;
  tourId: string;
  bookingId: string;
  diverId: string;
  instructorId?: string;
  rating: number; // 1-5 (전체 평점)
  title?: string;
  comment: string;
  categoryRatings?: ReviewCategoryRatings;
  photos: string[]; // 최대 10장
  videoUrl?: string;
  visibility: ReviewVisibility;
  reported: boolean;
  deleted: boolean;
  createdAt: string;
  instructorReply?: string;
  instructorReplyAt?: string;
}

export const INQUIRY_CATEGORIES = [
  "안전사고 신고",
  "강사 관련 불만",
  "환불/취소 문의",
  "기타 문의",
] as const;

export type InquiryCategory = (typeof INQUIRY_CATEGORIES)[number];

export type InquiryStatus = "pending" | "answered";

export interface Inquiry {
  id: string;
  tourId: string;
  bookingId: string;
  diverId: string;
  category: InquiryCategory;
  message: string;
  status: InquiryStatus;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  tourId: string;
  senderProfileId: string;
  senderName: string;
  senderRole: "diver" | "instructor" | "admin";
  body: string;
  createdAt: string;
}

// "violation"/"enforcement"는 과거(마이그레이션 이전) 강사 전용 정책의 레거시 카테고리로,
// 새 데이터는 diver/instructor로 명확히 구분된 카테고리를 사용한다.
export type PolicyCategory =
  | "refund"
  | "violation"
  | "enforcement"
  | "violation_diver"
  | "enforcement_diver"
  | "violation_instructor"
  | "enforcement_instructor";

export interface Policy {
  id: string;
  category: PolicyCategory;
  sortOrder: number;
  title: string;
  description: string | null;
  rate: string | null;
}

export type InstructorNotificationType =
  | "new_booking"
  | "forced_refund_penalty"
  | "min_participants_cancelled" // 최소 인원 미달로 예약 자동 취소/환불됨 (예약 단위)
  | "min_participants_proceed" // 최소 인원 미달이지만 강사가 "그대로 진행"을 선택해 투어 진행 (투어 단위, 책임 리마인드)
  | "min_participants_decision_needed" // 출발 30일 전, 최소 인원 미달로 강사의 진행/취소 결정이 필요함 (투어 단위)
  | "application_rejected" // 관리자가 강사 인증 신청을 반려함
  | "application_approved" // 관리자가 강사 인증 신청을 승인함
  | "document_review_completed" // 관리자가 강사의 제출 서류 수정요청을 확인 완료함
  | "arbitration_message" // 비밀 중재방에 관리자가 새 메시지를 남김
  | "new_review"; // 담당 투어에 새 후기가 등록됨

export interface InstructorNotification {
  id: string;
  instructorId: string;
  tourId: string;
  bookingId?: string; // 투어 단위 알림(min_participants_proceed)에는 없음
  tourTitle: string;
  diverName?: string; // 마스킹된 이름 저장 (예: 홍*동), 투어 단위 알림에는 없음
  selectedOptionNames?: string[];
  settlementAmount?: number; // 수수료 제외 강사 원금 정산 예정 금액
  message?: string; // 자유 텍스트 메시지(예: 강사 인증 반려 사유)
  createdAt: string;
  read: boolean;
  type: InstructorNotificationType;
}

export interface ArbitrationMessage {
  id: string;
  roomId: string; // 관례: `arb-{instructorId}`
  instructorId: string;
  senderRole: "instructor" | "admin";
  senderName: string;
  body: string;
  attachmentNames?: string[];
  /** attachmentNames와 같은 순서로 대응하는 실제 업로드 파일 URL(Supabase Storage 공개 URL). */
  attachmentUrls?: string[];
  createdAt: string;
}

/**
 * 관리자 ↔ 강사 전용 비공개 안내 메모. 이의신청/분쟁 조정 목적의 ArbitrationMessage(비밀
 * 중재방)와는 별개로, 관리자가 강사에게 서류 보완 요청이나 반려 사유 등 일반 안내를 남기고
 * 강사가 답할 수 있는 스레드다. 강사의 승인 여부와 무관하게 모든 강사에게 사용 가능하며,
 * 관리자와 해당 강사 본인만 열람할 수 있다.
 */
export interface InstructorAdminNote {
  id: string;
  instructorId: string;
  senderRole: "admin" | "instructor";
  senderName: string;
  body: string;
  createdAt: string;
}

export type TourCancellationClaimStatus = "pending" | "approved" | "rejected";

/**
 * 강사 귀책이 아닌 사유(예: 샵 중복예약)로 확정 예약이 있는 투어를 취소할 때 제출하는 증빙 건.
 * 강사가 취소 시점에 사유와 증빙(카톡 예약확인 캡처 등)을 제출하면, 관련 확정 예약은 즉시
 * 전액환불되고 정산도 일반 취소와 동일하게 취소 처리되지만, 관리자가 증빙을 검토해 승인하면
 * 1차 정산(80%)만 되살아나 지급 대상으로 복귀한다(2차 정산 20%는 투어가 실제 진행되지 않았으므로
 * 0원 처리). 반려 시에는 정산이 취소된 상태로 유지된다.
 */
export interface TourCancellationClaim {
  id: string;
  tourId: string;
  instructorId: string;
  reason: string;
  evidenceFileUrls: string[];
  /** 취소 시점에 전액환불 처리된, 이 건과 연관된 예약 id 목록. 승인 시 해당 예약들의 정산만 되살린다. */
  affectedBookingIds: string[];
  status: TourCancellationClaimStatus;
  adminNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export const SUPPORT_FAQ_CATEGORIES = ["예약", "환불", "결제", "투어", "강사", "기타"] as const;
export type SupportFaqCategory = (typeof SUPPORT_FAQ_CATEGORIES)[number];

export const DISPUTE_TYPES = ["예약 관련", "환불 관련", "안전 문제", "서비스 불만", "기타"] as const;
export type DisputeType = (typeof DISPUTE_TYPES)[number];

export const REPORT_TICKET_TYPES = ["욕설", "외부거래", "허위정보", "성희롱", "노쇼", "기타"] as const;
export type ReportTicketType = (typeof REPORT_TICKET_TYPES)[number];

export type SupportTicketType = "inquiry" | "dispute" | "report";
export type SupportTicketStatus = "접수" | "검토중" | "답변완료" | "종료";

export const SUPPORT_TICKET_STATUSES: SupportTicketStatus[] = ["접수", "검토중", "답변완료", "종료"];

/** 플랫폼 고객센터 통합 접수(1:1 문의 / 분쟁조정 / 신고)를 표현한다. */
export interface SupportTicket {
  id: string;
  userId: string;
  bookingId?: string;
  type: SupportTicketType;
  category?: string;
  title?: string;
  content: string;
  attachmentNames: string[];
  status: SupportTicketStatus;
  adminReply?: string;
  createdAt: string;
}

export type BusinessInquiryStatus = "접수" | "답변완료";

export const BUSINESS_INQUIRY_STATUSES: BusinessInquiryStatus[] = ["접수", "답변완료"];

/** 기업/단체(워크샵·사내 행사 등) 전용 문의 게시판. support_tickets와 달리 로그인 없이도
 *  누구나(비회원 포함) 등록할 수 있고, 조회/답변은 관리자만 가능하다. */
export interface BusinessInquiry {
  id: string;
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  message: string;
  status: BusinessInquiryStatus;
  adminReply?: string;
  createdAt: string;
}

export interface NewBusinessInquiryInput {
  companyName: string;
  contactName: string;
  phone: string;
  email: string;
  message: string;
}

export const NOTICE_CATEGORIES = ["일반", "점검", "이벤트", "정책 변경", "안전"] as const;
export type NoticeCategory = (typeof NOTICE_CATEGORIES)[number];

/** 관리자가 등록하는 플랫폼 공지사항. */
export interface Notice {
  id: string;
  title: string;
  content: string;
  category: NoticeCategory;
  pinned: boolean;
  createdAt: string;
}
