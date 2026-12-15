import { kickRefunds } from "@/lib/payment";
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type {
  ArbitrationMessage,
  InstructorAdminNote,
  Booking,
  BusinessInquiry,
  BusinessInquiryStatus,
  NewBusinessInquiryInput,
  Center,
  ChatMessage,
  Coupon,
  DiveCenter,
  Inquiry,
  InquiryCategory,
  InstructorBusinessType,
  InstructorNotification,
  InstructorProfile,
  Notice,
  Payout,
  Penalty,
  Profile,
  Report,
  Review,
  ReviewCategoryRatings,
  SelectedOption,
  SupportTicket,
  SupportTicketStatus,
  SupportTicketType,
  Tour,
  TourCancellationClaim,
  TourCancellationClaimStatus,
  TourItineraryDay,
  TourOption,
  TourSettlement,
  SettlementConfirmation,
  SettlementDayEntry,
  UnderMinParticipantsPolicy, CompanionInfo,} from "@/types";
import { MOCK_ADMIN_PROFILE, MOCK_DIVE_CENTERS } from "@/data/mockData";
import { computeSettlement, formatKRW } from "@/lib/pricing";
import { computeRefundRate, computeRefundAmount } from "@/lib/refund";
import { shouldEvaluateAutoClose, MIN_PARTICIPANTS_AUTO_CANCEL_REASON, ADMIN_FORCED_CLOSURE_REASON } from "@/lib/tourAutoClose";
import { sendPushToProfile } from "@/lib/push";
import { isSampleContent } from "@/lib/sampleContent";
import { APP_REVIEW_EMAIL } from "@/hooks/useSampleLock";
import { sendEmailToProfile } from "@/lib/email";
import { maskName } from "@/lib/masking";
import { supabase } from "@/integrations/supabase/client";
import { useRole } from "@/contexts/RoleContext";
import { CHAT_ENABLED } from "@/lib/features";

const BOOKMARK_STORAGE_KEY = "allblue-bookmarked-tours";
const INSTRUCTOR_BOOKMARK_STORAGE_KEY = "allblue-bookmarked-instructors";

function mapPenaltyRow(row: {
  id: string;
  instructor_id: string;
  violation_type: string;
  description: string | null;
  voided?: boolean | null;
  created_at: string;
}): Penalty {
  return {
    id: row.id,
    instructorId: row.instructor_id,
    violationType: row.violation_type as Penalty["violationType"],
    description: row.description ?? "",
    voided: row.voided ?? false,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapProfileRow(row: any): Profile {
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    phone: row.phone ?? "",
    gender: row.gender ?? "male",
    status: row.status,
    createdAt: row.created_at,
    avatarUrl: row.avatar_url ?? undefined,
    bio: row.bio ?? undefined,
    snoring: row.snoring ?? false,
    smoking: row.smoking ?? false,
    birthDate: row.birth_date ?? undefined,
    cCardAgency: row.c_card_agency ?? undefined,
    cCardNumber: row.c_card_number ?? undefined,
    cCardPhotoPath: row.c_card_photo_path ?? undefined,
    logCount: row.log_count ?? undefined,
    emergencyContactName: row.emergency_contact_name ?? undefined,
    emergencyContactPhone: row.emergency_contact_phone ?? undefined,
    insuranceInfo: row.insurance_info ?? undefined,
    bankName: row.bank_name ?? undefined,
    accountHolder: row.account_holder ?? undefined,
    accountNumber: row.account_number ?? undefined,
    bankbookFileName: row.bankbook_file_name ?? undefined,
    bankbookPath: row.bankbook_path ?? undefined,
    idDocumentPath: row.id_document_path ?? undefined,
  };
}

function mapInstructorRow(row: {
  id: string;
  profile_id: string | null;
  created_at: string;
  name: string;
  nickname?: string | null;
  avatar_url: string | null;
  agency: string | null;
  level?: string | null;
  license_file_names: string[] | null;
  license_file_paths?: string[] | null;
  insurance_file_paths?: string[] | null;
  bank_verified_at?: string | null;
  bank_verified_by?: string | null;
  documents_pending_review?: boolean | null;
  signature_data_url: string | null;
  verified_status: boolean;
  verified_at?: string | null;
  verified_by?: string | null;
  rejected_at?: string | null;
  rejection_reason?: string | null;
  pledge_signed?: boolean | null;
  pledge_signed_at?: string | null;
  pledge_version?: string | null;
  business_type?: string | null;
  business_license_file_name?: string | null;
  business_license_path?: string | null;
  total_logs: number;
  experience_years: number;
  completion_rate: number;
  rating: number;
  penalty_count: number;
  penalty_reason?: string | null;
  bio: string | null;
  languages?: string[] | null;
  specialty_tags?: string[] | null;
  teaching_philosophy?: string | null;
  favorite_diving?: string | null;
  sns_instagram?: string | null;
  sns_youtube?: string | null;
  sns_facebook?: string | null;
  sns_blog?: string | null;
  sns_homepage?: string | null;
}): InstructorProfile {
  return {
    id: row.id,
    profileId: row.profile_id ?? "",
    createdAt: row.created_at,
    name: row.name,
    nickname: row.nickname?.trim() || undefined,
    avatarUrl: row.avatar_url ?? undefined,
    agency: row.agency ?? undefined,
    level: row.level ?? undefined,
    licenseFileNames: row.license_file_names ?? [],
    licenseFilePaths: row.license_file_paths ?? [],
    insuranceFilePaths: row.insurance_file_paths ?? [],
    bankVerifiedAt: row.bank_verified_at ?? undefined,
    bankVerifiedBy: row.bank_verified_by ?? undefined,
    documentsPendingReview: row.documents_pending_review ?? false,
    signatureDataUrl: row.signature_data_url ?? undefined,
    verified: row.verified_status,
    verifiedAt: row.verified_at ?? undefined,
    verifiedBy: row.verified_by ?? undefined,
    rejectedAt: row.rejected_at ?? undefined,
    rejectionReason: row.rejection_reason ?? undefined,
    pledgeSigned: row.pledge_signed ?? false,
    pledgeSignedAt: row.pledge_signed_at ?? undefined,
    pledgeVersion: row.pledge_version ?? undefined,
    businessType: (row.business_type as InstructorProfile["businessType"]) ?? undefined,
    businessLicenseFileName: row.business_license_file_name ?? undefined,
    businessLicensePath: row.business_license_path ?? undefined,
    totalLogs: row.total_logs,
    experienceYears: row.experience_years,
    completionRate: Number(row.completion_rate),
    rating: Number(row.rating),
    penaltyCount: row.penalty_count,
    penaltyReason: row.penalty_reason ?? undefined,
    bio: row.bio ?? "",
    languages: row.languages ?? undefined,
    specialtyTags: row.specialty_tags ?? undefined,
    teachingPhilosophy: row.teaching_philosophy ?? undefined,
    favoriteDiving: row.favorite_diving ?? undefined,
    snsInstagram: row.sns_instagram ?? undefined,
    snsYoutube: row.sns_youtube ?? undefined,
    snsFacebook: row.sns_facebook ?? undefined,
    snsBlog: row.sns_blog ?? undefined,
    snsHomepage: row.sns_homepage ?? undefined,
  };
}

function mapCenterRow(row: {
  id: string;
  name: string;
  country: string | null;
  address: string;
  google_map: string | null;
  homepage: string | null;
  instagram: string | null;
  phone: string | null;
  features: string[] | null;
  status?: string | null;
  rejection_reason?: string | null;
  created_at: string;
}): Center {
  return {
    id: row.id,
    name: row.name,
    country: row.country ?? undefined,
    address: row.address,
    googleMap: row.google_map ?? undefined,
    homepage: row.homepage ?? undefined,
    instagram: row.instagram ?? undefined,
    phone: row.phone ?? undefined,
    features: row.features ?? [],
    // status 컬럼이 아직 마이그레이션 전이라 없을 수도 있으므로 기본값은 approved로 둔다
    // (기존에 이미 등록된 센터들이 갑자기 전부 "승인 대기"로 바뀌어 노출되지 않는 사고 방지).
    status: (row.status as Center["status"]) ?? "approved",
    rejectionReason: row.rejection_reason ?? undefined,
    createdAt: row.created_at,
  };
}

function mapSupportTicketRow(row: {
  id: string;
  user_id: string;
  booking_id: string | null;
  type: string;
  category: string | null;
  title: string | null;
  content: string;
  attachment_names: string[] | null;
  status: string;
  admin_reply: string | null;
  created_at: string;
}): SupportTicket {
  return {
    id: row.id,
    userId: row.user_id,
    bookingId: row.booking_id ?? undefined,
    type: row.type as SupportTicketType,
    category: row.category ?? undefined,
    title: row.title ?? undefined,
    content: row.content,
    attachmentNames: row.attachment_names ?? [],
    status: row.status as SupportTicketStatus,
    adminReply: row.admin_reply ?? undefined,
    createdAt: row.created_at,
  };
}

function mapBusinessInquiryRow(row: {
  id: string;
  company_name: string;
  contact_name: string;
  phone: string;
  email: string;
  message: string;
  status: string;
  admin_reply: string | null;
  created_at: string;
}): BusinessInquiry {
  return {
    id: row.id,
    companyName: row.company_name,
    contactName: row.contact_name,
    phone: row.phone,
    email: row.email,
    message: row.message,
    status: row.status as BusinessInquiryStatus,
    adminReply: row.admin_reply ?? undefined,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTourRow(row: any): Tour {
  return {
    id: row.id,
    instructorId: row.instructor_id,
    centerId: row.center_id ?? undefined,
    createdAt: row.created_at ?? new Date().toISOString(),
    title: row.title,
    country: row.country,
    site: row.site,
    activityTypes: row.activity_types ?? [],
    minLogCount: row.min_log_count ?? undefined,
    tags: row.tags ?? [],
    certificationLevel: row.certification_level,
    mainImageUrl: row.main_image_url,
    galleryUrls: row.gallery_urls ?? [],
    startDate: row.start_date,
    endDate: row.end_date,
    recruitmentDeadline: row.recruitment_deadline,
    basePrice: Number(row.base_price),
    waterTempC: Number(row.water_temp_c ?? 0),
    visibilityM: Number(row.visibility_m ?? 0),
    rating: Number(row.rating ?? 0),
    maxParticipants: row.max_participants,
    minParticipants: row.min_participants ?? 1,
    manualParticipantCount: row.manual_participant_count ?? 0,
    underMinPolicy: (row.under_min_policy ?? "cancel") as Tour["underMinPolicy"],
    autoCloseProcessed: row.auto_close_processed ?? false,
    underMinDecisionPending: row.under_min_decision_pending ?? false,
    status: row.status,
    description: row.description ?? "",
    // 웹에서는 채팅 기능이 없으므로(토스 심사) 예전에 저장된 "그룹채팅 이용" 포함 항목을 바꿔 보여준다.
    inclusions: (row.inclusions ?? []).map((item) =>
      !CHAT_ENABLED && item === "그룹채팅 이용" ? "투어 공지·일정 안내" : item,
    ),
    exclusions: row.exclusions ?? [],
    prepNotes: row.prep_notes ?? "",
    customOptions: (row.custom_options ?? []) as TourOption[],
    isConfirmed: row.is_confirmed,
    oneOnOneCare: row.one_on_one_care ?? false,
    pledgeSignerName: row.pledge_signer_name ?? undefined,
    pledgeAgreedAt: row.pledge_agreed_at ?? undefined,
    pledgeSignatureDataUrl: row.pledge_signature_data_url ?? undefined,
    instructorNotice: row.instructor_notice ?? undefined,
    itineraryDays: (row.itinerary_days ?? undefined) as Tour["itineraryDays"],
    adminStatus: (row.admin_status ?? undefined) as Tour["adminStatus"],
    cancelledAt: row.cancelled_at ?? undefined,
    meetingPoint: row.meeting_point ?? "",
    meetingTime: row.meeting_time ?? "",
    flightInfo: (row.flight_info ?? undefined) as Tour["flightInfo"],
    divePlan: row.dive_plan ?? undefined,
    pickupInfo: row.pickup_info ?? undefined,
    onsiteCostNotes: row.onsite_cost_notes ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapBookingRow(row: any): Booking {
  return {
    id: row.id,
    tourId: row.tour_id,
    diverId: row.diver_id,
    diverName: row.diver_name,
    basePrice: Number(row.base_price),
    optionsCost: Number(row.options_cost),
    selectedOptions: (row.selected_options ?? []) as SelectedOption[],
    platformFee: Number(row.platform_fee),
    totalPaid: Number(row.total_paid),
    onSiteBalance: Number(row.on_site_balance),
    couponCode: row.coupon_code ?? undefined,
    discountAmount: row.discount_amount !== null && row.discount_amount !== undefined ? Number(row.discount_amount) : undefined,
    paymentMethod: row.payment_method,
    gender: row.gender,
    snoring: row.snoring,
    smoking: row.smoking,
    drinking: row.drinking ?? false,
    roomNote: row.room_note ?? undefined,
    roomNo: row.room_no ?? undefined,
    depositStatus: row.deposit_status,
    status: row.status,
    createdAt: row.created_at,
    cancelReason: row.cancel_reason ?? undefined,
    refundRate: row.refund_rate !== null ? Number(row.refund_rate) : undefined,
    refundAmount: row.refund_amount !== null ? Number(row.refund_amount) : undefined,
    cancelRequestedAt: row.cancel_requested_at ?? undefined,
    evidenceFileNames: row.evidence_file_names ?? undefined,
    flightInfo: row.flight_info ?? undefined,
    passportInfo: row.passport_info ?? undefined,
    participantCount: row.participant_count != null ? Number(row.participant_count) : 1,
    companionNames: row.companion_names ?? undefined,
    companions: Array.isArray(row.companions) ? (row.companions as CompanionInfo[]) : [],
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapCouponRow(row: any): Coupon {
  return {
    id: row.id,
    code: row.code,
    discountType: row.discount_type,
    discountValue: Number(row.discount_value),
    minPurchase: Number(row.min_purchase ?? 0),
    maxDiscount: row.max_discount !== null && row.max_discount !== undefined ? Number(row.max_discount) : undefined,
    expiresAt: row.expires_at ?? undefined,
    usageLimit: row.usage_limit !== null && row.usage_limit !== undefined ? Number(row.usage_limit) : undefined,
    usedCount: Number(row.used_count ?? 0),
    active: row.active,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapReviewRow(row: any): Review {
  return {
    id: row.id,
    tourId: row.tour_id,
    bookingId: row.booking_id,
    diverId: row.diver_id,
    instructorId: row.instructor_id ?? undefined,
    rating: Number(row.rating),
    title: row.title ?? undefined,
    comment: row.comment ?? "",
    categoryRatings: (row.category_ratings ?? undefined) as ReviewCategoryRatings | undefined,
    photos: row.photos ?? [],
    videoUrl: row.video_url ?? undefined,
    visibility: (row.visibility as Review["visibility"]) ?? "public",
    reported: row.reported,
    deleted: row.deleted,
    createdAt: row.created_at,
    instructorReply: row.instructor_reply ?? undefined,
    instructorReplyAt: row.instructor_reply_at ?? undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapReportRow(row: any): Report {
  return {
    id: row.id,
    targetType: row.target_type,
    targetId: row.target_id,
    targetName: row.target_name,
    violationType: row.violation_type,
    description: row.description ?? "",
    status: row.status,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapPayoutRow(row: any): Payout {
  return {
    id: row.id,
    instructorId: row.instructor_id,
    bookingId: row.booking_id,
    firstAmount: Number(row.first_amount),
    secondAmount: Number(row.second_amount),
    status: row.status,
    // 원천징수 관련 컬럼은 payouts_directory 뷰에서 본인 강사/관리자에게만 값이 내려오고,
    // 그 외 열람자에게는 null로 마스킹되어 온다 (금액 필드와 동일한 보안 정책).
    withholdingTaxRate:
      row.withholding_tax_rate === null || row.withholding_tax_rate === undefined
        ? undefined
        : Number(row.withholding_tax_rate),
    withholdingTaxAmount:
      row.withholding_tax_amount === null || row.withholding_tax_amount === undefined
        ? undefined
        : Number(row.withholding_tax_amount),
    netPayoutAmount:
      row.net_payout_amount === null || row.net_payout_amount === undefined
        ? undefined
        : Number(row.net_payout_amount),
    businessTypeAtPayout: row.business_type_at_payout ?? null,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapInquiryRow(row: any): Inquiry {
  return {
    id: row.id,
    tourId: row.tour_id,
    bookingId: row.booking_id,
    diverId: row.diver_id,
    category: row.category,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapChatMessageRow(row: any): ChatMessage {
  return {
    id: row.id,
    tourId: row.tour_id,
    senderProfileId: row.sender_profile_id,
    senderName: row.sender_name,
    senderRole: row.sender_role,
    body: row.body,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTourSettlementRow(row: any): TourSettlement {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rawEntries: any[] = Array.isArray(row.entries) ? row.entries : [];
  return {
    tourId: row.tour_id,
    entries: rawEntries.map((e) => ({
      dayNumber: Number(e?.dayNumber) || 0,
      participantIds: Array.isArray(e?.participantIds) ? e.participantIds : [],
      expenses: Array.isArray(e?.expenses) ? e.expenses : [],
    })),
    instructorSettledAt: row.instructor_settled_at ?? undefined,
    updatedAt: row.updated_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapSettlementConfirmationRow(row: any): SettlementConfirmation {
  return {
    tourId: row.tour_id,
    diverId: row.diver_id,
    confirmedAt: row.confirmed_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapArbitrationMessageRow(row: any): ArbitrationMessage {
  return {
    id: row.id,
    roomId: row.room_id,
    instructorId: row.instructor_id,
    senderRole: row.sender_role,
    senderName: row.sender_name,
    body: row.body,
    attachmentNames: row.attachment_names ?? undefined,
    attachmentUrls: row.attachment_urls ?? undefined,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapInstructorAdminNoteRow(row: any): InstructorAdminNote {
  return {
    id: row.id,
    instructorId: row.instructor_id,
    senderRole: row.sender_role,
    senderName: row.sender_name,
    body: row.body,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapTourCancellationClaimRow(row: any): TourCancellationClaim {
  return {
    id: row.id,
    tourId: row.tour_id,
    instructorId: row.instructor_id,
    reason: row.reason,
    evidenceFileUrls: row.evidence_file_urls ?? [],
    affectedBookingIds: row.affected_booking_ids ?? [],
    status: row.status,
    adminNote: row.admin_note ?? undefined,
    reviewedBy: row.reviewed_by ?? undefined,
    reviewedAt: row.reviewed_at ?? undefined,
    createdAt: row.created_at,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mapInstructorNotificationRow(row: any): InstructorNotification {
  return {
    id: row.id,
    instructorId: row.instructor_id,
    tourId: row.tour_id,
    bookingId: row.booking_id ?? undefined,
    tourTitle: row.tour_title,
    diverName: row.diver_name ?? undefined,
    selectedOptionNames: row.selected_option_names ?? undefined,
    settlementAmount: row.settlement_amount ?? undefined,
    message: row.message ?? undefined,
    createdAt: row.created_at,
    read: row.read,
    type: row.type,
  };
}

/**
 * instructor_notifications 테이블에 알림을 기록한다(insert-only, fire-and-forget).
 * 실제 상태 갱신은 실시간 구독(INSERT 이벤트)이 담당하므로 여기서는 로컬 state를
 * 직접 건드리지 않는다 — arbitration_messages/chat_messages와 동일한 패턴.
 */
async function persistInstructorNotification(
  notification: Omit<InstructorNotification, "id" | "read">,
): Promise<void> {
  const { error } = await supabase.from("instructor_notifications").insert({
    instructor_id: notification.instructorId,
    tour_id: notification.tourId,
    booking_id: notification.bookingId ?? null,
    tour_title: notification.tourTitle,
    diver_name: notification.diverName ?? null,
    selected_option_names: notification.selectedOptionNames ?? null,
    settlement_amount: notification.settlementAmount ?? null,
    message: notification.message ?? null,
    type: notification.type,
    created_at: notification.createdAt,
  });
  if (error) {
    console.error("[persistInstructorNotification] instructor_notifications insert 실패:", error);
  }
}

export interface NewBookingInput {
  tourId: string;
  diverId?: string; // 실 로그인 다이버의 profiles.id — 없으면 게스트 예약으로 처리
  diverName: string;
  basePrice: number;
  optionsCost: number;
  selectedOptions: SelectedOption[];
  platformFee: number;
  totalPaid: number;
  onSiteBalance: number;
  couponCode?: string;
  discountAmount?: number;
  paymentMethod: Booking["paymentMethod"];
  gender: Booking["gender"];
  snoring: boolean;
  smoking: boolean;
  drinking: boolean;
  roomNote?: string;
  /** 이 예약으로 결제/확정할 인원 수 (본인 포함, 기본 1명). */
  participantCount?: number;
  /** 2명 이상 예약 시 본인 외 동반자 이름 (선택, 자유 텍스트) — companions가 있으면 무시되고
   * 그 이름들로 자동 채워진다. companions 없이 이 값만 넘기는 옛 호출부와의 하위호환용. */
  companionNames?: string;
  /** 본인 외 동반자별 상세 참가자 정보 (성별/코골이/흡연/음주/직접입력). */
  companions?: CompanionInfo[];
}

interface NewTourInput {
  instructorId: string;
  centerId?: string;
  title: string;
  country: string;
  site: string;
  activityTypes: Tour["activityTypes"];
  minLogCount?: number;
  tags?: string[];
  certificationLevel: Tour["certificationLevel"];
  mainImageUrl: string;
  galleryUrls: string[];
  startDate: string;
  endDate: string;
  recruitmentDeadline: string;
  basePrice: number;
  waterTempC: number;
  visibilityM: number;
  maxParticipants: number;
  minParticipants: number;
  underMinPolicy: Tour["underMinPolicy"];
  description: string;
  inclusions: string[];
  exclusions: string[];
  prepNotes: string;
  customOptions: TourOption[];
  oneOnOneCare?: boolean;
  pledgeSignerName: string;
  pledgeAgreedAt: string;
  pledgeSignatureDataUrl?: string;
  meetingPoint: string;
  meetingTime: string;
  itineraryDays: TourItineraryDay[];
  flightInfo?: Tour["flightInfo"];
  divePlan?: string;
  pickupInfo?: string;
  onsiteCostNotes?: string;
}

/** 강사가 기존 투어를 수정할 때 사용하는 부분 업데이트 입력. 지정한 필드만 갱신한다. */
interface UpdateTourInput {
  centerId?: string;
  title?: string;
  country?: string;
  site?: string;
  activityTypes?: Tour["activityTypes"];
  minLogCount?: number;
  tags?: string[];
  certificationLevel?: Tour["certificationLevel"];
  mainImageUrl?: string;
  galleryUrls?: string[];
  startDate?: string;
  endDate?: string;
  recruitmentDeadline?: string;
  basePrice?: number;
  maxParticipants?: number;
  minParticipants?: number;
  manualParticipantCount?: number;
  description?: string;
  inclusions?: string[];
  exclusions?: string[];
  prepNotes?: string;
  customOptions?: TourOption[];
  oneOnOneCare?: boolean;
  meetingPoint?: string;
  meetingTime?: string;
  itineraryDays?: TourItineraryDay[];
  flightInfo?: Tour["flightInfo"];
  waterTempC?: number;
  visibilityM?: number;
  divePlan?: string;
  pickupInfo?: string;
  onsiteCostNotes?: string;
}

interface NewCenterInput {
  name: string;
  country?: string;
  address: string;
  googleMap?: string;
  homepage?: string;
  instagram?: string;
  phone?: string;
  features: string[];
  /**
   * 관리자가 AdminCentersPage에서 직접 등록할 때만 "approved"를 명시적으로 넘긴다.
   * 강사가 투어 생성 중 "새 센터 등록"으로 넣는 경우는 생략하면 기본값 "pending"이 적용되어,
   * 관리자 승인 전까지는 다른 강사의 "기존 센터 선택" 목록에 노출되지 않는다.
   */
  status?: "pending" | "approved";
}

interface NewInstructorSignupInput {
  name: string;
  /** 이름 앞에 붙는 닉네임 (예: ALEX). 선택. */
  nickname?: string;
  phone: string;
  gender: Profile["gender"];
  licenseFileNames: string[];
  licenseFilePaths?: string[];
  signatureDataUrl?: string;
  bio: string;
  pledgeSigned?: boolean;
  businessType?: InstructorBusinessType;
  businessLicenseFileName?: string;
  businessLicensePath?: string;
  settlementPledgeAgreed?: boolean;
  // 관리자 승인 심사에 필요한 서류 — 실제 파일은 InstructorApplicationForm에서 이미
  // instructor-documents 버킷에 업로드를 마친 뒤, 그 저장 경로만 여기로 전달된다.
  bankName?: string;
  accountHolder?: string;
  accountNumber?: string;
  bankbookFileName?: string;
  bankbookPath?: string;
  idDocumentPath?: string;
  insuranceFileNames?: string[];
  insuranceFilePaths?: string[];
}

interface NewDiverSignupInput {
  name: string;
  phone: string;
  gender: Profile["gender"];
}

interface NewInquiryInput {
  tourId: string;
  bookingId: string;
  diverId: string;
  category: InquiryCategory;
  message: string;
}

interface NewReviewInput {
  tourId: string;
  bookingId: string;
  diverId: string;
  instructorId?: string;
  rating: number;
  title?: string;
  comment: string;
  categoryRatings?: ReviewCategoryRatings;
  photos?: string[];
  videoUrl?: string;
  /** "public"(전체공개, 기본값) | "instructor_only"(강사/관리자만 공개) */
  visibility?: Review["visibility"];
}

interface NewSupportTicketInput {
  userId: string;
  bookingId?: string;
  type: SupportTicketType;
  category?: string;
  title?: string;
  content: string;
  attachmentNames?: string[];
}

interface AppDataContextValue {
  tours: Tour[];
  toursLoading: boolean;
  instructors: InstructorProfile[];
  instructorsLoading: boolean;
  instructorProfiles: Profile[];
  diverProfiles: Profile[];
  publicProfiles: Profile[];
  /** 투어별 "확정된 예약 참가자 수" 합계 — 이름/성별 등 개인정보 없이 숫자만 담은
   * public_tour_booking_counts 뷰에서 가져온다. bookings 테이블 자체는 RLS로
   * 본인/담당 강사/관리자만 조회 가능해서, 그걸로 정원(X/N명)을 계산하면
   * 게스트나 다른 다이버 눈에는 다른 사람 예약이 안 보여 정원이 실제보다
   * 적게 표시되고 초과예약 방지도 깨지는 문제가 있었다 — 반드시 이 값을
   * 통해서 정원을 계산해야 한다 (bookings 배열을 직접 reduce하지 말 것). */
  getConfirmedParticipantCount: (tourId: string) => number;
  /** 채팅방에서 담당 강사/관리자가 아닌 일반 참가자가 다른 참가자 목록을 볼 때 쓰는,
   * 이름이 이미 마스킹된 상태로 DB에서 내려오는 목록을 가져온다(get_tour_participants_masked
   * 함수 호출). bookings 배열은 RLS로 본인 예약만 담겨 있어 그대로 쓰면 안 된다. 반환값은
   * Booking 타입이지만 결제 관련 필드 등은 채팅방 참가자 화면에서 쓰지 않으므로 0/빈값으로
   * 채워져 있다 — 절대 다른 화면(결제 내역 등)에 재사용하지 말 것. */
  fetchMaskedTourParticipants: (tourId: string) => Promise<Booking[]>;
  adminProfile: Profile;
  bookings: Booking[];
  bookingsLoading: boolean;
  payouts: Payout[];
  penalties: Penalty[];
  reports: Report[];
  chatMessages: ChatMessage[];
  tourSettlements: TourSettlement[];
  settlementConfirmations: SettlementConfirmation[];
  bookmarkedTourIds: string[];
  bookmarkedInstructorIds: string[];
  reviews: Review[];
  inquiries: Inquiry[];
  instructorNotifications: InstructorNotification[];
  arbitrationMessages: ArbitrationMessage[];
  instructorAdminNotes: InstructorAdminNote[];
  tourCancellationClaims: TourCancellationClaim[];
  centers: Center[];
  centersLoading: boolean;
  supportTickets: SupportTicket[];
  supportTicketsLoading: boolean;
  businessInquiries: BusinessInquiry[];
  businessInquiriesLoading: boolean;
  notices: Notice[];
  coupons: Coupon[];

  addTour: (input: NewTourInput) => Promise<Tour>;
  resolveUnderMinDecision: (tourId: string, decision: UnderMinParticipantsPolicy) => Promise<void>;
  forceCancelTourBookings: (tourId: string) => Promise<number>;
  cancelTourByInstructor: (
    tourId: string,
    reason: string,
    evidenceFileUrls: string[],
  ) => Promise<TourCancellationClaim>;
  reviewTourCancellationClaim: (
    claimId: string,
    approved: boolean,
    adminNote: string,
    reviewedBy: string,
  ) => Promise<void>;
  updateTourNotice: (tourId: string, notice: string) => Promise<void>;
  updateTourItinerary: (tourId: string, days: TourItineraryDay[]) => Promise<void>;
  updateTourMeetingInfo: (tourId: string, meetingPoint: string, meetingTime: string) => Promise<void>;
  updateTour: (tourId: string, patch: UpdateTourInput) => Promise<void>;
  setTourAdminStatus: (tourId: string, adminStatus: Tour["adminStatus"]) => Promise<void>;
  closeTourRecruiting: (tourId: string) => Promise<void>;
  deleteTour: (tourId: string) => Promise<void>;
  updateBookingTravelInfo: (bookingId: string, input: { flightInfo?: string; passportInfo?: string }) => Promise<void>;
  updateDiverProfile: (
    diverId: string,
    updates: {
      name?: string;
      phone?: string;
      avatarUrl?: string;
      bio?: string;
      birthDate?: string;
      cCardAgency?: string;
      cCardNumber?: string;
      cCardPhotoPath?: string;
      logCount?: number;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      insuranceInfo?: string;
    },
  ) => Promise<void>;
  addBooking: (input: NewBookingInput) => Promise<Booking>;
  /** 결제 승인 뒤 서버(verify-payment)가 만든 예약을 불러와 화면 상태에 반영하고 정산·강사 알림을 처리한다. */
  registerPaidBooking: (bookingId: string) => Promise<Booking>;
  submitInstructorApplication: (input: NewInstructorSignupInput) => Promise<InstructorProfile>;
  addDiverSignup: (input: NewDiverSignupInput) => Profile;
  registerDiverProfile: (profile: Profile) => void;
  setProfileStatus: (profileId: string, status: Profile["status"]) => Promise<void>;
  setPayoutStatus: (payoutId: string, status: Payout["status"]) => Promise<void>;
  addReport: (input: Omit<Report, "id" | "createdAt" | "status">) => Promise<void>;
  resolveReport: (reportId: string) => Promise<void>;
  addChatMessage: (input: Omit<ChatMessage, "id" | "createdAt">) => Promise<void>;
  getTourSettlement: (tourId: string) => TourSettlement | undefined;
  getSettlementConfirmations: (tourId: string) => SettlementConfirmation[];
  saveTourSettlement: (tourId: string, entries: SettlementDayEntry[]) => Promise<void>;
  finalizeTourSettlement: (tourId: string, entries: SettlementDayEntry[]) => Promise<void>;
  reopenTourSettlement: (tourId: string) => Promise<void>;
  confirmSettlement: (tourId: string) => Promise<void>;
  unconfirmSettlement: (tourId: string) => Promise<void>;
  setInstructorVerified: (instructorId: string, verified: boolean, verifiedBy?: string) => Promise<void>;
  rejectInstructorApplication: (instructorId: string, reason: string, rejectedBy?: string) => Promise<void>;
  setInstructorPenalty: (instructorId: string, penaltyCount: number, reason?: string) => Promise<void>;
  voidPenalty: (penaltyId: string, instructorId: string) => Promise<void>;
  updateInstructorProfile: (
    instructorId: string,
    updates: {
      name?: string;
      nickname?: string;
      phone?: string;
      agency?: string;
      level?: string;
      totalLogs?: number;
      experienceYears?: number;
      bio?: string;
      licenseFileNames?: string[];
      avatarUrl?: string;
      languages?: string[];
      specialtyTags?: string[];
      teachingPhilosophy?: string;
      favoriteDiving?: string;
      snsInstagram?: string;
      snsYoutube?: string;
      snsFacebook?: string;
      snsBlog?: string;
      snsHomepage?: string;
      businessType?: InstructorBusinessType;
      businessLicenseFileName?: string;
      businessLicensePath?: string;
    },
  ) => Promise<void>;
  submitInstructorDocumentCorrection: (
    instructorId: string,
    updates: {
      idDocumentPath?: string;
      bankbookPath?: string;
      bankbookFileName?: string;
      licenseFileNames?: string[];
      licenseFilePaths?: string[];
      bankName?: string;
      accountHolder?: string;
      accountNumber?: string;
    },
  ) => Promise<void>;
  clearInstructorDocumentReview: (instructorId: string) => Promise<void>;
  setInstructorBankVerified: (instructorId: string, verified: boolean, verifiedBy?: string) => Promise<void>;
  toggleBookmark: (tourId: string) => void;
  isBookmarked: (tourId: string) => boolean;
  toggleInstructorBookmark: (instructorId: string) => void;
  isInstructorBookmarked: (instructorId: string) => boolean;
  addInquiry: (input: NewInquiryInput) => Promise<Inquiry>;
  addReview: (input: NewReviewInput) => Promise<Review>;
  getReviewByBookingId: (bookingId: string) => Review | undefined;
  getReviewsByTourId: (tourId: string) => Review[];
  getReviewsByInstructorId: (instructorId: string) => Review[];
  reportReview: (reviewId: string) => Promise<void>;
  replyToReview: (reviewId: string, reply: string) => Promise<void>;
  deleteReview: (reviewId: string) => Promise<void>;
  getCouponByCode: (code: string) => Promise<Coupon | undefined>;
  addCoupon: (input: Omit<Coupon, "id" | "createdAt" | "usedCount">) => Promise<Coupon>;
  toggleCouponActive: (couponId: string) => Promise<void>;
  deleteCoupon: (couponId: string) => Promise<void>;
  markInstructorNotificationRead: (notificationId: string) => void;
  cancelBooking: (bookingId: string, reason: string) => Promise<{ refundRate: number; refundAmount: number }>;
  updateBookingRoom: (bookingId: string, roomNo: string | null) => Promise<void>;
  /** 동반자(companions 배열 안의 특정 인원) 개인의 방 번호를 배정/수정한다. companions는
   * jsonb라 컬럼 추가 없이 해당 인덱스의 객체에 roomNo만 채워서 통째로 업데이트한다. */
  updateCompanionRoom: (bookingId: string, companionIndex: number, roomNo: string | null) => Promise<void>;
  submitCancellationForReview: (bookingId: string, reason: string, evidenceFileNames: string[]) => Promise<void>;
  resolveCancellationReview: (bookingId: string, approved: boolean, rejectReason?: string) => Promise<void>;
  /** addBooking 성공 직후 create_booking_settlement RPC가 실패해 정산(payouts)이 누락된
   * 예약을 관리자가 다시 시도할 때 사용. 예약 자체는 이미 확정된 상태라 되돌리지 않고,
   * 정산 생성만 재시도한다. */
  retryBookingSettlement: (bookingId: string) => Promise<void>;
  addArbitrationMessage: (input: Omit<ArbitrationMessage, "id" | "createdAt">) => Promise<void>;
  addInstructorAdminNote: (input: Omit<InstructorAdminNote, "id" | "createdAt">) => Promise<void>;
  addCenter: (input: NewCenterInput) => Promise<Center>;
  updateCenter: (centerId: string, updates: NewCenterInput) => Promise<void>;
  setCenterStatus: (centerId: string, status: "approved" | "rejected", reason?: string) => Promise<void>;
  deleteCenter: (centerId: string) => Promise<void>;
  addSupportTicket: (input: NewSupportTicketInput) => Promise<SupportTicket>;
  updateSupportTicketStatus: (ticketId: string, status: SupportTicketStatus, adminReply?: string) => Promise<void>;
  addBusinessInquiry: (input: NewBusinessInquiryInput) => Promise<void>;
  updateBusinessInquiryStatus: (inquiryId: string, status: BusinessInquiryStatus, adminReply?: string) => Promise<void>;
  addNotice: (input: Omit<Notice, "id" | "createdAt">) => Notice;
  deleteNotice: (noticeId: string) => void;

  getInstructorById: (id: string) => InstructorProfile | undefined;
  getInstructorProfileById: (id: string) => Profile | undefined;
  getTourById: (id: string) => Tour | undefined;
  getDiveCenterByInstructorId: (id: string) => DiveCenter | undefined;
  getCenterById: (id: string) => Center | undefined;
}

const AppDataContext = createContext<AppDataContextValue | undefined>(undefined);

let idCounter = 1000;
// 예전에는 idCounter가 매 페이지 로드마다 1000부터 다시 시작해서, 실제 DB에 이미
// "inst-1001" 같은 낮은 번호의 행이 있으면(과거 세션에서 생성된 실데이터/QA 테스트 데이터)
// 새로 생성한 id가 그것과 그대로 충돌했다 — insert가 PK 중복(409)으로 조용히 실패해도
// 호출부에서 에러를 확인하지 않아 "가입은 성공했다고 뜨지만 실제로는 강사/다이버 등
// 레코드가 DB에 하나도 생성되지 않은" 유령 계정이 만들어지는 버그의 근본 원인이었다.
// (미인증 강사가 로그아웃이 안 되던 문제, 관리자 승인 큐에 강사가 안 뜨던 문제 모두 이 때문.)
// 타임스탬프+랜덤 문자열을 섞어 세션 간에도 절대 충돌하지 않도록 한다.
function nextId(prefix: string): string {
  idCounter += 1;
  const entropy = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  return `${prefix}-${entropy}${idCounter.toString(36)}`;
}

export function AppDataProvider({ children }: { children: ReactNode }) {
  // bookings_directory/payouts_directory/profiles_directory 뷰는 authenticated role에만
  // SELECT 권한이 있다(비로그인 anon은 401). 아래 부트스트랩 조회들이 로그인 여부와
  // 무관하게 즉시 실행되고 있어서, 비회원이 홈 화면만 열어도 매번 이 3개 뷰에 대해
  // 실패하는 요청이 나갔다(Supabase 로그에서 확인). 로그인 이후에 실행되도록 게이팅한다.
  const { isLoggedIn, authLoading, profile, role, user } = useRole();
  const [tours, setTours] = useState<Tour[]>([]);
  const [toursLoading, setToursLoading] = useState(true);
  const [instructors, setInstructors] = useState<InstructorProfile[]>([]);
  const [instructorsLoading, setInstructorsLoading] = useState(true);
  const [instructorProfiles, setInstructorProfiles] = useState<Profile[]>([]);
  const [diverProfiles, setDiverProfiles] = useState<Profile[]>([]);
  const [publicProfiles, setPublicProfiles] = useState<Profile[]>([]);
  const [tourConfirmedCounts, setTourConfirmedCounts] = useState<Record<string, number>>({});
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [payouts, setPayouts] = useState<Payout[]>([]);
  const [penalties, setPenalties] = useState<Penalty[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [tourSettlements, setTourSettlements] = useState<TourSettlement[]>([]);
  const [settlementConfirmations, setSettlementConfirmations] = useState<SettlementConfirmation[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [inquiries, setInquiries] = useState<Inquiry[]>([]);
  const [instructorNotifications, setInstructorNotifications] = useState<InstructorNotification[]>([]);
  const [arbitrationMessages, setArbitrationMessages] = useState<ArbitrationMessage[]>([]);
  const [instructorAdminNotes, setInstructorAdminNotes] = useState<InstructorAdminNote[]>([]);
  const [tourCancellationClaims, setTourCancellationClaims] = useState<TourCancellationClaim[]>([]);
  const [centers, setCenters] = useState<Center[]>([]);
  const [centersLoading, setCentersLoading] = useState(true);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [notices, setNotices] = useState<Notice[]>([
    {
      id: nextId("notice"),
      title: "ALL BLUE 서비스 이용약관 개정 안내",
      content: "예약 취소·환불 정책이 일부 개정되었습니다. 자세한 내용은 정책 페이지를 확인해주세요.",
      category: "정책 변경",
      pinned: true,
      createdAt: new Date().toISOString(),
    },
    {
      id: nextId("notice"),
      title: "정기 시스템 점검 안내",
      content: "매주 화요일 새벽 2시~4시 서비스 점검이 진행됩니다. 점검 시간 중에는 예약/결제가 일시 제한됩니다.",
      category: "점검",
      pinned: false,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [supportTicketsLoading, setSupportTicketsLoading] = useState(true);
  const [businessInquiries, setBusinessInquiries] = useState<BusinessInquiry[]>([]);
  const [businessInquiriesLoading, setBusinessInquiriesLoading] = useState(true);
  const [bookmarkedTourIds, setBookmarkedTourIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = window.localStorage.getItem(BOOKMARK_STORAGE_KEY);
      return stored ? (JSON.parse(stored) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [bookmarkedInstructorIds, setBookmarkedInstructorIds] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const stored = window.localStorage.getItem(INSTRUCTOR_BOOKMARK_STORAGE_KEY);
      return stored ? (JSON.parse(stored) as string[]) : [];
    } catch {
      return [];
    }
  });

  // 로그인 시 서버(favorites 테이블)에서 찜 목록을 불러와 로컬 상태와 동기화한다.
  // 로그인 전(게스트)에는 localStorage만 쓰다가, 로그인하는 순간 그때까지 로컬에만 있던
  // 찜을 서버로 업로드(마이그레이션)해서 계정에 묶는다 — 그래야 다른 기기에서 로그인해도
  // 같은 찜 목록이 보이고, 브라우저 데이터를 지워도 없어지지 않는다.
  useEffect(() => {
    if (!profile?.id) return;
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("favorites")
        .select("target_type, target_id")
        .eq("profile_id", profile.id);
      if (!active || error || !data) return;

      const serverTourIds = data.filter((f) => f.target_type === "tour").map((f) => f.target_id);
      const serverInstructorIds = data.filter((f) => f.target_type === "instructor").map((f) => f.target_id);
      const localOnlyTours = bookmarkedTourIds.filter((id) => !serverTourIds.includes(id));
      const localOnlyInstructors = bookmarkedInstructorIds.filter((id) => !serverInstructorIds.includes(id));

      const toInsert = [
        ...localOnlyTours.map((id) => ({ profile_id: profile.id, target_type: "tour" as const, target_id: id })),
        ...localOnlyInstructors.map((id) => ({ profile_id: profile.id, target_type: "instructor" as const, target_id: id })),
      ];
      if (toInsert.length > 0) {
        await supabase.from("favorites").insert(toInsert);
      }
      if (!active) return;
      setBookmarkedTourIds([...new Set([...serverTourIds, ...localOnlyTours])]);
      setBookmarkedInstructorIds([...new Set([...serverInstructorIds, ...localOnlyInstructors])]);
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  /**
   * 담당 강사(instructorId → instructors.profileId)에게 실제 OS 푸시를 시도한다.
   * VAPID 키가 설정되지 않은 환경(TODO: 실푸시 연동 필요)에서는 send-push Edge Function이
   * 스켈레톤 응답을 반환하므로 앱 동작에는 영향이 없다.
   */
  const notifyInstructorPush = (instructorId: string, title: string, body: string, url?: string) => {
    const instructor = instructors.find((i) => i.id === instructorId);
    if (instructor?.profileId) {
      void sendPushToProfile(instructor.profileId, { title, body, url });
      void sendEmailToProfile(instructor.profileId, { subject: title, body });
    }
  };

  /** 다이버(profiles.id === diverId)에게 실제 OS 푸시 + 이메일을 시도한다. */
  const notifyDiverPush = (diverId: string, title: string, body: string, url?: string) => {
    void sendPushToProfile(diverId, { title, body, url });
    void sendEmailToProfile(diverId, { subject: title, body });
  };

  // Enter Cloud(Supabase) `instructors` 테이블에서 강사 신뢰 데이터를 가져온다.
  // + realtime 구독 추가: 예전에는 1회성 fetch만 있어서 관리자가 인증 승인/반려를 처리해도
  // 해당 강사의 브라우저 세션에는 새로고침 전까지 전혀 반영되지 않았다(#235 회귀 방지).
  // 주의: 기존에는 UPDATE만 구독해서, 신규 강사가 "가입"할 때(instructors 행 INSERT)는
  // 관리자 화면에 새로고침 전까지 전혀 뜨지 않는 문제가 있었다 — INSERT도 함께 구독한다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase.from("instructors").select("*").order("id");
      if (!active) return;
      if (!error && data) setInstructors(data.map(mapInstructorRow));
      setInstructorsLoading(false);
    })();

    const channel = supabase
      .channel("instructors_all")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "instructors" },
        (payload) => {
          const inserted = mapInstructorRow(payload.new as Parameters<typeof mapInstructorRow>[0]);
          setInstructors((prev) => (prev.some((i) => i.id === inserted.id) ? prev : [...prev, inserted]));
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "instructors" },
        (payload) => {
          const updated = mapInstructorRow(payload.new as Parameters<typeof mapInstructorRow>[0]);
          // 서명은 instructor_signatures 로 옮겨져 실시간 내용엔 안 들어온다 — 이미 받아 둔 값을 유지.
          setInstructors((prev) =>
            prev.map((i) =>
              i.id === updated.id ? { ...updated, signatureDataUrl: updated.signatureDataUrl ?? i.signatureDataUrl } : i,
            ),
          );
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // 강사 서명은 본인·관리자만 읽을 수 있는 instructor_signatures 에 있다(보안 점검 2026-12-04).
  // 로그인한 뒤 강사 목록이 준비되면 읽을 수 있는 것만 받아서 합친다.
  useEffect(() => {
    if (!isLoggedIn || instructorsLoading) return;
    let active = true;
    (async () => {
      const { data, error } = await supabase.from("instructor_signatures").select("instructor_id, signature_data_url");
      if (!active || error || !data?.length) return;
      const byId = new Map(data.map((r) => [r.instructor_id, r.signature_data_url]));
      setInstructors((prev) =>
        prev.map((i) => (byId.has(i.id) ? { ...i, signatureDataUrl: byId.get(i.id) ?? undefined } : i)),
      );
    })();
    return () => {
      active = false;
    };
  }, [isLoggedIn, instructorsLoading]);

  // Enter Cloud(Supabase) `penalties_log` 테이블에서 강사 패널티 이력을 가져온다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("penalties_log")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (!error && data) setPenalties(data.map(mapPenaltyRow));
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    window.localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(bookmarkedTourIds));
  }, [bookmarkedTourIds]);

  useEffect(() => {
    window.localStorage.setItem(INSTRUCTOR_BOOKMARK_STORAGE_KEY, JSON.stringify(bookmarkedInstructorIds));
  }, [bookmarkedInstructorIds]);

  // Enter Cloud(Supabase) `centers` 테이블에서 이용센터 목록을 가져온다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase.from("centers").select("*").order("created_at");
      if (!active) return;
      if (!error && data) setCenters(data.map(mapCenterRow));
      setCentersLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Enter Cloud(Supabase) `support_tickets` 테이블에서 고객센터 접수 내역을 가져온다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("support_tickets")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (!error && data) setSupportTickets(data.map(mapSupportTicketRow));
      setSupportTicketsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Enter Cloud(Supabase) `business_inquiries` 테이블에서 기업/단체 문의를 가져온다.
  // RLS상 관리자만 조회 가능하므로, 관리자가 아닌 세션에서는 항상 빈 배열로 조용히 끝난다
  // (reports와 동일한 패턴 — 관리자 화면에서만 실제로 채워진다).
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("business_inquiries")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (!error && data) setBusinessInquiries(data.map(mapBusinessInquiryRow));
      setBusinessInquiriesLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Enter Cloud(Supabase) `tours` 테이블에서 투어 목록을 가져온다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase.from("tours").select("*").order("created_at", { ascending: false });
      if (!active) return;
      if (!error && data) setTours(data.map(mapTourRow));
      setToursLoading(false);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Enter Cloud(Supabase) `bookings` 테이블에서 예약 목록을 가져온다.
  // bookings_directory는 authenticated 전용 뷰라 로그인 확인 전(authLoading)이나 비회원일
  // 때는 조회 자체를 건너뛴다 — 로그인 상태가 바뀌면(비회원→로그인) 다시 실행된다.
  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn) {
      setBookingsLoading(false);
      return;
    }
    let active = true;
    (async () => {
      // 보안 강화 3단계(batch98): bookings 테이블은 이제 본인/담당강사/관리자만 직접 select
      // 가능하므로, 부트스트랩 조회는 컬럼별로 조건부 마스킹된 bookings_directory 뷰를 통해
      // 가져온다. (권한 없는 열람자는 결제금액/여권/항공편/취소사유/동반자명단이 null로
      // 내려온다. 같은 투어 동승자는 성별/방번호/코골이·흡연/인원수/선택옵션까지는 계속 볼 수 있다.)
      const { data, error } = await supabase
        .from("bookings_directory")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (!error && data) setBookings(data.map(mapBookingRow));
      setBookingsLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [authLoading, isLoggedIn]);

  // reviews / reports / inquiries / coupons — 로그인 여부와 무관하게 조회 가능한 것들.
  useEffect(() => {
    let active = true;
    (async () => {
      const [reviewsRes, reportsRes, inquiriesRes, couponsRes] = await Promise.all([
        supabase.from("reviews").select("*").order("created_at", { ascending: false }),
        supabase.from("reports").select("*").order("created_at", { ascending: false }),
        supabase.from("inquiries").select("*").order("created_at", { ascending: false }),
        supabase.from("coupons").select("*").order("created_at", { ascending: false }),
      ]);
      if (!active) return;
      // 샘플 후기는 실제 예약 후기가 아니므로 평점·후기 목록 어디에도 쓰지 않는다. DB 원본은 남겨 둔다.
      if (!reviewsRes.error && reviewsRes.data) {
        setReviews(reviewsRes.data.map(mapReviewRow).filter((r) => !isSampleContent(r.comment)));
      }
      if (!reportsRes.error && reportsRes.data) setReports(reportsRes.data.map(mapReportRow));
      if (!inquiriesRes.error && inquiriesRes.data) setInquiries(inquiriesRes.data.map(mapInquiryRow));
      if (!couponsRes.error && couponsRes.data) setCoupons(couponsRes.data.map(mapCouponRow));
    })();
    return () => {
      active = false;
    };
  }, []);

  // payouts / profiles(diver/instructor 목록) — payouts_directory/profiles_directory는
  // authenticated 전용 뷰라 로그인 확인 전이나 비회원일 때는 조회를 건너뛴다.
  useEffect(() => {
    if (authLoading) return;
    if (!isLoggedIn) return;
    let active = true;
    (async () => {
      const [payoutsRes, profilesRes] = await Promise.all([
        // 보안 강화 3단계(batch98): payouts 테이블은 이제 본인 강사/관리자만 직접 select
        // 가능하므로, 부트스트랩 조회는 payouts_directory 뷰를 통해 가져온다.
        supabase.from("payouts_directory").select("*").order("created_at", { ascending: false }),
        // 보안 강화 2단계(batch97): profiles 테이블은 이제 본인/관리자만 직접 select 가능하므로,
        // 부트스트랩 조회는 컬럼별로 조건부 마스킹된 profiles_directory 뷰를 통해서 가져온다.
        // (권한 없는 열람자는 전화번호/긴급연락처/C-Card 번호/보험정보가 null로 내려온다.
        // 같은 투어 동승자는 생년월일·C-Card 등급·로그수까지는 계속 볼 수 있다.)
        supabase.from("profiles_directory").select("*"),
      ]);
      if (!active) return;
      if (!payoutsRes.error && payoutsRes.data) setPayouts(payoutsRes.data.map(mapPayoutRow));
      if (!profilesRes.error && profilesRes.data) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const rows = profilesRes.data as any[];
        setDiverProfiles(rows.filter((r) => r.role === "diver").map(mapProfileRow));
        setInstructorProfiles(rows.filter((r) => r.role === "instructor").map(mapProfileRow));
      }
    })();
    return () => {
      active = false;
    };
  }, [authLoading, isLoggedIn]);

  // `profiles` 테이블 realtime 구독 — 회원관리/강사관리 화면(diverProfiles/instructorProfiles)이
  // 위 부트스트랩 fetch 이후로는 1회성 조회만 하고 있어서, 신규 가입자가 새로고침 전까지
  // 관리자 화면에 전혀 뜨지 않는 문제가 있었다(직접 profiles_directory 뷰는 realtime 구독
  // 대상이 될 수 없어 원본 테이블인 profiles를 구독한다 — RLS는 원본 테이블 정책을 그대로
  // 따르므로 관리자는 전체, 본인은 자신의 행 변경만 수신한다).
  useEffect(() => {
    const upsert = (setter: (updater: (prev: Profile[]) => Profile[]) => void, profile: Profile) => {
      setter((prev) =>
        prev.some((p) => p.id === profile.id) ? prev.map((p) => (p.id === profile.id ? profile : p)) : [...prev, profile],
      );
    };

    const handleChange = (payload: { new: Record<string, unknown> }) => {
      const row = payload.new as Parameters<typeof mapProfileRow>[0];
      if (!row?.id) return;
      const profile = mapProfileRow(row);
      // 강사 전환이 승인되면 같은 행의 역할이 바뀌므로, 이전 목록에서는 빼야 양쪽에 중복되지 않는다.
      if (profile.role === "diver") {
        upsert(setDiverProfiles, profile);
        setInstructorProfiles((prev) => prev.filter((p) => p.id !== profile.id));
      } else if (profile.role === "instructor") {
        upsert(setInstructorProfiles, profile);
        setDiverProfiles((prev) => prev.filter((p) => p.id !== profile.id));
      }
    };

    const channel = supabase
      .channel("profiles_all")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "profiles" }, handleChange)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, handleChange)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // `public_profiles` 뷰(이름/역할/상태만 노출되는 안전한 공개용 뷰)에서 전체 사용자를 가져온다.
  // 전화번호/C카드/비상연락처 등 민감정보는 이 뷰에 포함되지 않으므로, 리뷰 작성자 이름이나
  // 강사 공개 프로필의 정지 상태처럼 "본인/관리자/담당 강사"가 아니어도 봐야 하는 화면에서 사용한다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase.from("public_profiles").select("*");
      if (!active) return;
      if (!error && data) {
        setPublicProfiles(
          (data as { id: string; role: string; name: string; status: string; created_at: string }[]).map((row) => ({
            id: row.id,
            role: row.role as Profile["role"],
            name: row.name,
            phone: "",
            gender: "male",
            status: row.status as Profile["status"],
            createdAt: row.created_at,
            snoring: false,
            smoking: false,
          })),
        );
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // `public_tour_booking_counts` 뷰(투어별 확정 참가자 수 합계만 노출하는 안전한 공개
  // 뷰)에서 정원 표시/초과예약 방지에 쓸 숫자를 가져온다. bookings 테이블 자체는 RLS로
  // 막혀 있어 이 값 없이는 게스트/다른 다이버에게 정원이 실제보다 적게 보인다.
  const fetchTourConfirmedCounts = async () => {
    const { data, error } = await supabase.from("public_tour_booking_counts").select("*");
    if (!error && data) {
      const map: Record<string, number> = {};
      (data as { tour_id: string; confirmed_count: number | string }[]).forEach((row) => {
        map[row.tour_id] = Number(row.confirmed_count) || 0;
      });
      setTourConfirmedCounts(map);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await fetchTourConfirmedCounts();
    })();
    return () => {
      active = false;
    };
  }, []);

  // "현재인원"은 항상 실제 확정예약 합계(뷰 기반) + 관리자가 전화/현장 접수 등을 위해 수동으로
  // 더한 인원(manualParticipantCount)의 합이다 — 두 값을 한 곳에서만 더해서, 이 값을 쓰는
  // 모든 화면(투어 상세의 "N/M명 모집", 관리자 투어관리 등)이 항상 일관되게 보이게 한다.
  const getConfirmedParticipantCount = (tourId: string): number => {
    const manual = tours.find((t) => t.id === tourId)?.manualParticipantCount ?? 0;
    return (tourConfirmedCounts[tourId] ?? 0) + manual;
  };

  // 담당 강사/관리자가 아닌 일반 참가자가 채팅방에서 다른 참가자를 보려면, RLS로 제한된
  // bookings 배열 대신 서버에서 이미 이름을 마스킹해 내려주는 이 함수를 써야 한다. 결제 관련
  // 필드는 애초에 DB 함수가 내려주지 않으므로(민감 정보라 아예 안 보냄) 0/빈값으로 채워
  // Booking 타입만 맞춰준다 — 참가자 화면(이름/성별/코골이/방번호)에서만 쓰는 용도다.
  const fetchMaskedTourParticipants = async (tourId: string): Promise<Booking[]> => {
    const { data, error } = await supabase.rpc("get_tour_participants_masked", { p_tour_id: tourId });
    if (error || !data) {
      console.error("[fetchMaskedTourParticipants] 참가자 목록 조회 실패:", error);
      return [];
    }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (data as any[]).map((row) => ({
      id: row.id,
      tourId,
      diverId: row.diver_id,
      diverName: row.diver_name_masked,
      basePrice: 0,
      optionsCost: 0,
      selectedOptions: Array.isArray(row.selected_options) ? row.selected_options : [],
      platformFee: 0,
      totalPaid: 0,
      onSiteBalance: 0,
      paymentMethod: "card",
      gender: row.gender,
      snoring: !!row.snoring,
      smoking: !!row.smoking,
      drinking: !!row.drinking,
      roomNote: row.room_note ?? undefined,
      roomNo: row.room_no ?? undefined,
      depositStatus: "paid",
      status: row.status,
      createdAt: "",
      participantCount: row.participant_count != null ? Number(row.participant_count) : 1,
      companionNames: undefined,
      companions: [],
    }));
  };

  // `chat_messages` 테이블 실시간 구독 (투어 그룹채팅)
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("chat_messages")
        .select("*")
        .order("created_at", { ascending: true });
      if (!active) return;
      if (!error && data) setChatMessages(data.map(mapChatMessageRow));
    })();

    const channel = supabase
      .channel("chat_messages_all")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload) => {
          setChatMessages((prev) => [...prev, mapChatMessageRow(payload.new)]);
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // `tour_settlements` + `tour_settlement_confirmations` 실시간 구독 (투어 정산 가계부/확인).
  // chat_messages와 동일한 fetch + realtime 패턴. 정산은 강사가 저장/마감하고 다이버가 확인하므로
  // 새로고침 없이 양쪽 화면이 실시간으로 갱신되어야 한다.
  useEffect(() => {
    let active = true;
    (async () => {
      const [settlementsRes, confirmationsRes] = await Promise.all([
        supabase.from("tour_settlements").select("*"),
        supabase.from("tour_settlement_confirmations").select("*"),
      ]);
      if (!active) return;
      if (!settlementsRes.error && settlementsRes.data)
        setTourSettlements(settlementsRes.data.map(mapTourSettlementRow));
      if (!confirmationsRes.error && confirmationsRes.data)
        setSettlementConfirmations(confirmationsRes.data.map(mapSettlementConfirmationRow));
    })();

    const channel = supabase
      .channel("tour_settlements_all")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tour_settlements" },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const oldTourId = (payload.old as { tour_id?: string })?.tour_id;
            setTourSettlements((prev) => prev.filter((s) => s.tourId !== oldTourId));
            return;
          }
          const incoming = mapTourSettlementRow(payload.new);
          setTourSettlements((prev) => {
            const rest = prev.filter((s) => s.tourId !== incoming.tourId);
            return [...rest, incoming];
          });
        },
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "tour_settlement_confirmations" },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const old = payload.old as { tour_id?: string; diver_id?: string };
            setSettlementConfirmations((prev) =>
              prev.filter((c) => !(c.tourId === old?.tour_id && c.diverId === old?.diver_id)),
            );
            return;
          }
          const incoming = mapSettlementConfirmationRow(payload.new);
          setSettlementConfirmations((prev) => {
            const rest = prev.filter(
              (c) => !(c.tourId === incoming.tourId && c.diverId === incoming.diverId),
            );
            return [...rest, incoming];
          });
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // `arbitration_messages` 테이블 실시간 구독 (강사↔최고관리자 비밀 중재방)
  // 예전에는 이 state가 로컬 메모리에만 쌓여서 새로고침하거나 상대방이 다른 세션에서
  // 접속하면 대화가 전혀 보이지 않는 문제가 있었다(강사와 관리자가 실제로 대화 불가).
  // chat_messages와 동일한 fetch + realtime 패턴으로 바꿔 실제로 영속화되도록 한다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("arbitration_messages")
        .select("*")
        .order("created_at", { ascending: true });
      if (!active) return;
      if (!error && data) setArbitrationMessages(data.map(mapArbitrationMessageRow));
    })();

    const channel = supabase
      .channel("arbitration_messages_all")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "arbitration_messages" },
        (payload) => {
          setArbitrationMessages((prev) => [...prev, mapArbitrationMessageRow(payload.new)]);
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // `instructor_admin_notes` 테이블 실시간 구독 (관리자 ↔ 강사 전용 비공개 안내 메모).
  // arbitration_messages와 동일한 fetch + realtime 패턴 — 새로고침/다른 세션에서도 대화가
  // 그대로 보이도록 서버에서 실시간으로 반영한다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("instructor_admin_notes")
        .select("*")
        .order("created_at", { ascending: true });
      if (!active) return;
      if (!error && data) setInstructorAdminNotes(data.map(mapInstructorAdminNoteRow));
    })();

    const channel = supabase
      .channel("instructor_admin_notes_all")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "instructor_admin_notes" },
        (payload) => {
          // addInstructorAdminNote가 보낸 사람 화면에는 이미 낙관적으로 반영해두므로, 그 본인에게
          // 같은 메시지가 realtime으로 다시 도착했을 때 중복 추가되지 않도록 id로 막는다.
          const incoming = mapInstructorAdminNoteRow(payload.new);
          setInstructorAdminNotes((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming],
          );
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // `tour_cancellation_claims` 테이블 실시간 구독 (강사 귀책 아닌 사유의 투어 취소 증빙 검토 큐).
  // instructor_admin_notes와 동일한 fetch + realtime 패턴 — 관리자 검토 큐와 강사 본인 화면
  // 양쪽에서 새로고침 없이 실시간으로 반영되어야 한다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("tour_cancellation_claims")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (!error && data) setTourCancellationClaims(data.map(mapTourCancellationClaimRow));
    })();

    const channel = supabase
      .channel("tour_cancellation_claims_all")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "tour_cancellation_claims" },
        (payload) => {
          setTourCancellationClaims((prev) =>
            prev.some((c) => c.id === payload.new.id)
              ? prev
              : [mapTourCancellationClaimRow(payload.new), ...prev],
          );
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "tour_cancellation_claims" },
        (payload) => {
          const updated = mapTourCancellationClaimRow(payload.new);
          setTourCancellationClaims((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  // `instructor_notifications` 테이블 실시간 구독.
  // 예전에는 이 state가 useState([])로 시작해서 브라우저 세션 로컬 메모리에만 쌓였다 —
  // 새로고침하면 전부 사라지고, 다른 세션(다른 관리자/강사 기기)에서 발생한 이벤트는
  // 절대 보이지 않았다(신규예약/강제환불/최소인원 이벤트 등 강사·관리자 알림 전체에 해당).
  // arbitration_messages와 동일한 fetch + realtime 패턴으로 바꿔 실제로 영속화한다.
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error } = await supabase
        .from("instructor_notifications")
        .select("*")
        .order("created_at", { ascending: false });
      if (!active) return;
      if (!error && data) setInstructorNotifications(data.map(mapInstructorNotificationRow));
    })();

    const channel = supabase
      .channel("instructor_notifications_all")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "instructor_notifications" },
        (payload) => {
          setInstructorNotifications((prev) => [mapInstructorNotificationRow(payload.new), ...prev]);
        },
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "instructor_notifications" },
        (payload) => {
          const updated = mapInstructorNotificationRow(payload.new);
          setInstructorNotifications((prev) => prev.map((n) => (n.id === updated.id ? updated : n)));
        },
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, []);

  /**
   * 최소 인원 자동 마감 평가 — 실제 서버 크론잡이 없는 인메모리/데모 아키텍처이므로,
   * tours/bookings가 로드되거나 갱신될 때마다 "투어 출발일 30일 전을 지났고 아직
   * 처리되지 않은" 투어를 찾아 즉시 평가한다(클라이언트 로드 시점 기준 시뮬레이션).
   * - 확정 예약 수 >= minParticipants: 모집만 마감(status: closed), 투어는 그대로 진행. 결정 불필요.
   * - 미달: 자동으로 진행/취소를 결정하지 않고 모집만 마감한 뒤, underMinDecisionPending을 true로
   *   표시해 강사에게 결정을 요청한다. 실제 진행/취소 확정은 resolveUnderMinDecision()에서 처리한다.
   */
  useEffect(() => {
    if (toursLoading || bookingsLoading) return;

    const targets = tours.filter((t) => shouldEvaluateAutoClose(t));
    if (targets.length === 0) return;

    targets.forEach((tour) => {
      const confirmedBookings = bookings.filter((b) => b.tourId === tour.id && b.status === "confirmed");
      const meetsMinimum = confirmedBookings.length >= tour.minParticipants;

      if (meetsMinimum) {
        setTours((prev) =>
          prev.map((t) => (t.id === tour.id ? { ...t, status: "closed", autoCloseProcessed: true } : t)),
        );
        // 주의: 이 useEffect는 다이버든 강사든 누구 화면이 열려있어도 트리거될 수 있어서,
        // "본인 소유 투어만 수정 가능"이라는 일반 RLS 정책으로는 이 쓰기가 막힌다(RLS 보안
        // 강화 1단계 batch96 참고). apply_tour_auto_close() RPC가 min_participants 충족
        // 여부를 서버에서 직접 재계산하므로(클라이언트 판단은 낙관적 UI 갱신용일 뿐) 안전하다.
        supabase
          .rpc("apply_tour_auto_close", { p_tour_id: tour.id })
          .then(({ error }) => {
            if (error) {
              console.error("[autoCloseEvaluation] tours 업데이트 실패(meetsMinimum):", error);
            }
          });
        return;
      }

      setTours((prev) =>
        prev.map((t) =>
          t.id === tour.id
            ? { ...t, status: "closed", autoCloseProcessed: true, underMinDecisionPending: true }
            : t,
        ),
      );
      // 위와 동일한 이유로 apply_tour_auto_close() RPC를 호출한다.
      supabase
        .rpc("apply_tour_auto_close", { p_tour_id: tour.id })
        .then(({ error }) => {
          if (error) {
            console.error("[autoCloseEvaluation] tours 업데이트 실패(underMin):", error);
          }
        });

      void persistInstructorNotification({
        instructorId: tour.instructorId,
        tourId: tour.id,
        tourTitle: tour.title,
        createdAt: new Date().toISOString(),
        type: "min_participants_decision_needed",
      });
      notifyInstructorPush(
        tour.instructorId,
        "최소 인원 미달 - 결정이 필요합니다",
        `${tour.title} 투어가 최소 인원 미달입니다. 그대로 진행할지 취소할지 강사 콘솔에서 선택해주세요.`,
        "/instructor",
      );
    });
  }, [tours, bookings, toursLoading, bookingsLoading]);

  /**
   * 강사 — 최소 인원 미달로 결정 대기 중인 투어에 대해 "그대로 진행" 또는 "투어 취소(전액환불)"를 확정한다.
   * "취소"를 선택하면 해당 투어의 확정 예약을 모두 취소·전액환불하고 정산 예정 지급을 보류한다.
   */
  const resolveUnderMinDecision = async (
    tourId: string,
    decision: UnderMinParticipantsPolicy,
  ): Promise<void> => {
    const tour = tours.find((t) => t.id === tourId);
    if (!tour) return;

    const decidedAt = new Date().toISOString();

    setTours((prev) =>
      prev.map((t) =>
        t.id === tourId
          ? {
              ...t,
              underMinPolicy: decision,
              underMinDecisionPending: false,
              isConfirmed: decision === "cancel" ? false : t.isConfirmed,
              // 취소 결정 시 모집 상태도 확실히 "마감"으로 고정한다 — 자동 마감 로직이 이미 처리한 상태이지만,
              // 실제 예약 가능 여부(TourDetail)와 홈/검색 노출이 이 값에 의존하므로 이중으로 보장한다.
              status: decision === "cancel" ? "closed" : t.status,
              cancelledAt: decision === "cancel" ? decidedAt : t.cancelledAt,
            }
          : t,
      ),
    );
    {
      const { error } = await supabase
        .from("tours")
        .update({
          under_min_policy: decision,
          under_min_decision_pending: false,
          ...(decision === "cancel" ? { is_confirmed: false, status: "closed", cancelled_at: decidedAt } : {}),
        })
        .eq("id", tourId);
      // 이 저장이 실패하면 새로고침 시 결정 대기 패널이 다시 나타나는 문제가 재현되므로,
      // 원인 파악을 위해 반드시 콘솔에 에러를 남긴다.
      if (error) {
        // eslint-disable-next-line no-console
        console.error("[resolveUnderMinDecision] tours 업데이트 실패:", error);
      }
    }

    const confirmedBookings = bookings.filter((b) => b.tourId === tourId && b.status === "confirmed");

    if (decision === "cancel") {
      const cancelRequestedAt = decidedAt;
      confirmedBookings.forEach((booking) => {
        const refundRate = 1.0; // 출발 미확정 취소이므로 기존 규정상 전액 환불
        const refundAmount = computeRefundAmount(booking.totalPaid, refundRate);
        setBookings((prev) =>
          prev.map((b) =>
            b.id === booking.id
              ? {
                  ...b,
                  status: "cancelled",
                  cancelReason: MIN_PARTICIPANTS_AUTO_CANCEL_REASON,
                  refundRate,
                  refundAmount,
                  cancelRequestedAt,
                }
              : b,
          ),
        );
        // refund_rate/refund_amount는 서버 컬럼 권한이 회수돼 있어 직접 update로는 못 바꾼다
        // (마이그레이션 20260813150000) — 반드시 이 RPC를 통해야 하고, 실제 환불율도
        // 서버에서 다시 계산되므로 위에서 로컬로 계산한 refundRate/refundAmount는 낙관적 UI
        // 갱신용일 뿐이다.
        void supabase
          .rpc("cancel_booking_with_refund", {
            p_booking_id: booking.id,
            p_reason: MIN_PARTICIPANTS_AUTO_CANCEL_REASON,
            p_full_refund: true,
          })
          .then(({ error }) => {
            if (error) console.error("[resolveUnderMinDecision] bookings 취소/정산 RPC 실패:", error);
            else kickRefunds();
          });

        setPayouts((prev) =>
          prev.map((p) => (p.bookingId === booking.id && p.status !== "released" ? { ...p, status: "cancelled" } : p)),
        );

        void persistInstructorNotification({
          instructorId: tour.instructorId,
          tourId: tour.id,
          bookingId: booking.id,
          tourTitle: tour.title,
          diverName: maskName(booking.diverName),
          selectedOptionNames: booking.selectedOptions.map((o) => o.name),
          settlementAmount: 0,
          createdAt: cancelRequestedAt,
          type: "min_participants_cancelled",
        });
        notifyDiverPush(
          booking.diverId,
          "투어가 취소되었습니다",
          `${tour.title} 투어가 최소 인원 미달로 취소되어 전액 환불됩니다.`,
          "/mypage",
        );
      });
    } else {
      // "그대로 진행" — 투어 단위로 강사에게 책임 리마인드 알림을 1건 발행하고, 확정 다이버들에게도 알린다.
      void persistInstructorNotification({
        instructorId: tour.instructorId,
        tourId: tour.id,
        tourTitle: tour.title,
        createdAt: new Date().toISOString(),
        type: "min_participants_proceed",
      });
      confirmedBookings.forEach((booking) => {
        notifyDiverPush(
          booking.diverId,
          "투어가 예정대로 진행됩니다",
          `${tour.title} 투어가 최소 인원 미달이지만 예정대로 진행됩니다.`,
          `/chat/${tourId}`,
        );
      });
    }
    // "취소" 결정이면 확정 인원이 줄어드니 정원 카운트를 다시 맞춰준다("진행" 결정은 인원이
    // 그대로라 변화 없지만, 매번 분기하는 것보다 단순하게 항상 다시 조회한다).
    void fetchTourConfirmedCounts();
  };

  /**
   * 관리자가 투어를 강제 정지시킬 때, 이미 확정된 예약을 일괄 전액환불 취소 처리한다.
   * (관리자 귀책/운영상 사유의 강제 마감이므로 다이버에게 불이익이 없도록 항상 100% 환불)
   * 반환값: 취소 처리된 예약 건수.
   */
  const forceCancelTourBookings = async (tourId: string): Promise<number> => {
    const tour = tours.find((t) => t.id === tourId);
    if (!tour) return 0;

    const confirmedBookings = bookings.filter((b) => b.tourId === tourId && b.status === "confirmed");
    const cancelRequestedAt = new Date().toISOString();

    confirmedBookings.forEach((booking) => {
      const refundRate = 1.0;
      const refundAmount = computeRefundAmount(booking.totalPaid, refundRate);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === booking.id
            ? {
                ...b,
                status: "cancelled",
                cancelReason: ADMIN_FORCED_CLOSURE_REASON,
                refundRate,
                refundAmount,
                cancelRequestedAt,
              }
            : b,
        ),
      );
      // refund_rate/refund_amount는 서버 컬럼 권한이 회수돼 있어(마이그레이션 20260813150000)
      // 이 RPC로만 취소/전액환불을 반영할 수 있다.
      void supabase
        .rpc("cancel_booking_with_refund", {
          p_booking_id: booking.id,
          p_reason: ADMIN_FORCED_CLOSURE_REASON,
          p_full_refund: true,
        })
        .then(({ error }) => {
          if (error) console.error("[forceCancelTourBookings] bookings 취소/정산 RPC 실패:", error);
            else kickRefunds();
        });

      setPayouts((prev) =>
        prev.map((p) => (p.bookingId === booking.id && p.status !== "released" ? { ...p, status: "cancelled" } : p)),
      );

      notifyDiverPush(
        booking.diverId,
        "투어가 취소되었습니다",
        `${tour.title} 투어가 운영 사정으로 취소되어 전액 환불됩니다.`,
        "/mypage",
      );
    });

    setTours((prev) => prev.map((t) => (t.id === tourId ? { ...t, cancelledAt: cancelRequestedAt } : t)));
    const { error: cancelledAtError } = await supabase
      .from("tours")
      .update({ cancelled_at: cancelRequestedAt })
      .eq("id", tourId);
    // 예약 취소/환불은 위에서 이미 RPC로 확정됐으므로 여기서 실패해도 롤백하진 않는다 —
    // 다만 로그는 남겨서 "취소" 표시(cancelledAt)만 저장 안 된 경우를 나중에 추적할 수 있게 한다.
    if (cancelledAtError) console.error("[forceCancelTourBookings] tours.cancelled_at 업데이트 실패:", cancelledAtError);

    void fetchTourConfirmedCounts();
    return confirmedBookings.length;
  };

  /**
   * 강사 — 확정 예약이 있는 투어를 강사 본인 사정(예: 샵 중복예약)으로 취소하면서 증빙을 제출한다.
   * 확정 예약은 즉시 전액환불 처리되고 투어는 마감(closed)되며, 연결된 정산은 일반 취소와 동일하게
   * cancelled 처리된다. 이 함수 자체는 정산을 되살리지 않는다 — 관리자가 증빙을 검토해 승인하면
   * (reviewTourCancellationClaim) 그때 1차 정산(80%)만 되살아난다.
   */
  const cancelTourByInstructor = async (
    tourId: string,
    reason: string,
    evidenceFileUrls: string[],
  ): Promise<TourCancellationClaim> => {
    const tour = tours.find((t) => t.id === tourId);
    if (!tour) throw new Error("투어 정보를 찾을 수 없습니다.");

    const confirmedBookings = bookings.filter((b) => b.tourId === tourId && b.status === "confirmed");
    const cancelRequestedAt = new Date().toISOString();
    const cancelReason = `강사 사정으로 인한 투어 취소(증빙 제출, 관리자 검토 대기): ${reason}`;

    confirmedBookings.forEach((booking) => {
      const refundRate = 1.0;
      const refundAmount = computeRefundAmount(booking.totalPaid, refundRate);
      setBookings((prev) =>
        prev.map((b) =>
          b.id === booking.id
            ? { ...b, status: "cancelled", cancelReason, refundRate, refundAmount, cancelRequestedAt }
            : b,
        ),
      );
      // refund_rate/refund_amount는 서버 컬럼 권한이 회수돼 있어(마이그레이션 20260813150000)
      // 이 RPC로만 취소/전액환불을 반영할 수 있다. 강사가 자기 투어를 취소하는 경우이므로
      // owns_tour로 전액환불(p_full_refund)이 허용된다.
      void supabase
        .rpc("cancel_booking_with_refund", { p_booking_id: booking.id, p_reason: cancelReason, p_full_refund: true })
        .then(({ error }) => {
          if (error) console.error("[cancelTourByInstructor] bookings 취소/정산 RPC 실패:", error);
            else kickRefunds();
        });

      setPayouts((prev) =>
        prev.map((p) => (p.bookingId === booking.id && p.status !== "released" ? { ...p, status: "cancelled" } : p)),
      );

      notifyDiverPush(
        booking.diverId,
        "투어가 취소되었습니다",
        `${tour.title} 투어가 강사 사정으로 취소되어 전액 환불됩니다.`,
        "/mypage",
      );
    });

    setTours((prev) => prev.map((t) => (t.id === tourId ? { ...t, status: "closed", cancelledAt: cancelRequestedAt } : t)));
    const { error: statusUpdateError } = await supabase
      .from("tours")
      .update({ status: "closed", cancelled_at: cancelRequestedAt })
      .eq("id", tourId);
    if (statusUpdateError) console.error("[cancelTourByInstructor] tours 상태 업데이트 실패:", statusUpdateError);

    const affectedBookingIds = confirmedBookings.map((b) => b.id);
    const { data, error } = await supabase
      .from("tour_cancellation_claims")
      .insert({
        tour_id: tourId,
        instructor_id: tour.instructorId,
        reason,
        evidence_file_urls: evidenceFileUrls,
        affected_booking_ids: affectedBookingIds,
      })
      .select()
      .single();

    if (error || !data) {
      console.error("[cancelTourByInstructor] tour_cancellation_claims insert 실패:", error);
      throw new Error(
        error?.message ? `취소 접수에 실패했습니다: ${error.message}` : "취소 접수에 실패했습니다.",
      );
    }

    const claim = mapTourCancellationClaimRow(data);
    setTourCancellationClaims((prev) => [claim, ...prev]);

    void fetchTourConfirmedCounts();

    return claim;
  };

  const addTour = async (input: NewTourInput): Promise<Tour> => {
    const { data, error } = await supabase
      .from("tours")
      .insert({
        instructor_id: input.instructorId,
        center_id: input.centerId,
        title: input.title,
        country: input.country,
        site: input.site,
        activity_types: input.activityTypes,
        min_log_count: input.minLogCount ?? null,
        tags: input.tags ?? [],
        certification_level: input.certificationLevel,
        main_image_url: input.mainImageUrl,
        gallery_urls: input.galleryUrls,
        start_date: input.startDate,
        end_date: input.endDate,
        recruitment_deadline: input.recruitmentDeadline,
        base_price: input.basePrice,
        water_temp_c: input.waterTempC,
        visibility_m: input.visibilityM,
        max_participants: input.maxParticipants,
        min_participants: input.minParticipants,
        under_min_policy: input.underMinPolicy,
        description: input.description,
        inclusions: input.inclusions,
        exclusions: input.exclusions,
        prep_notes: input.prepNotes,
        custom_options: input.customOptions,
        one_on_one_care: input.oneOnOneCare ?? false,
        pledge_signer_name: input.pledgeSignerName,
        pledge_agreed_at: input.pledgeAgreedAt,
        pledge_signature_data_url: input.pledgeSignatureDataUrl,
        meeting_point: input.meetingPoint,
        meeting_time: input.meetingTime,
        itinerary_days: input.itineraryDays,
        flight_info: input.flightInfo ?? null,
        dive_plan: input.divePlan?.trim() || null,
        pickup_info: input.pickupInfo?.trim() || null,
        onsite_cost_notes: input.onsiteCostNotes?.trim() || null,
      })
      .select()
      .single();

    if (!error && data) {
      const tour = mapTourRow(data);
      setTours((prev) => [tour, ...prev]);
      return tour;
    }

    // 저장 실패 시 로컬에만 존재하는 "가짜" 투어를 만들지 않는다 — 강사 화면에는 보이지만
    // DB에 저장되지 않아 다른 회원/비회원에게는 영원히 노출되지 않는 유령 투어 버그의 원인이었다.
    // 대신 에러를 그대로 던져 호출부(TourCreateForm)에서 실패를 사용자에게 알리도록 한다.
    throw error ?? new Error("투어 등록에 실패했습니다.");
  };

  /** 강사 — 참가자 대시보드/그룹채팅 상단에 고정되는 공지사항을 갱신한다. */
  const updateTourNotice = async (tourId: string, notice: string) => {
    let previous: Tour | undefined;
    setTours((prev) => {
      previous = prev.find((t) => t.id === tourId);
      return prev.map((t) => (t.id === tourId ? { ...t, instructorNotice: notice } : t));
    });
    const { error } = await supabase.from("tours").update({ instructor_notice: notice }).eq("id", tourId);
    if (error) {
      console.error("[updateTourNotice] tours 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setTours((prev) => prev.map((t) => (t.id === tourId ? rolledBack : t)));
      }
      throw new Error(error.message ? `공지 저장에 실패했습니다: ${error.message}` : "공지 저장에 실패했습니다.");
    }
  };

  /** 강사 — 참가자 대시보드 [일정] 탭의 일자별 일정을 갱신한다. */
  const updateTourItinerary = async (tourId: string, days: TourItineraryDay[]) => {
    let previous: Tour | undefined;
    setTours((prev) => {
      previous = prev.find((t) => t.id === tourId);
      return prev.map((t) => (t.id === tourId ? { ...t, itineraryDays: days } : t));
    });
    const { error } = await supabase.from("tours").update({ itinerary_days: days }).eq("id", tourId);
    if (error) {
      console.error("[updateTourItinerary] tours 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setTours((prev) => prev.map((t) => (t.id === tourId ? rolledBack : t)));
      }
      throw new Error(error.message ? `일정 저장에 실패했습니다: ${error.message}` : "일정 저장에 실패했습니다.");
    }
  };

  /** 강사 — 집합 장소/시간을 갱신한다(투어 생성 시 입력한 값을 이후에도 수정/저장할 수 있도록). */
  const updateTourMeetingInfo = async (tourId: string, meetingPoint: string, meetingTime: string) => {
    let previous: Tour | undefined;
    setTours((prev) => {
      previous = prev.find((t) => t.id === tourId);
      return prev.map((t) => (t.id === tourId ? { ...t, meetingPoint, meetingTime } : t));
    });
    const { error } = await supabase
      .from("tours")
      .update({ meeting_point: meetingPoint, meeting_time: meetingTime })
      .eq("id", tourId);
    if (error) {
      console.error("[updateTourMeetingInfo] tours 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setTours((prev) => prev.map((t) => (t.id === tourId ? rolledBack : t)));
      }
      throw new Error(
        error.message ? `집합 정보 저장에 실패했습니다: ${error.message}` : "집합 정보 저장에 실패했습니다.",
      );
    }
  };

  /**
   * 강사 본인 — 이미 등록한 투어의 세부 정보를 수정한다. patch에 담긴 필드만 갱신하며,
   * 예약이 있는 투어는 가격/날짜/인원 같은 핵심 조건을 호출부(TourEditForm)에서 아예
   * 잠가두고 항상 기존 값을 그대로 다시 보내도록 되어있다.
   */
  const updateTour = async (tourId: string, patch: UpdateTourInput) => {
    const dbPatch: Record<string, unknown> = {};
    if (patch.centerId !== undefined) dbPatch.center_id = patch.centerId;
    if (patch.title !== undefined) dbPatch.title = patch.title;
    if (patch.country !== undefined) dbPatch.country = patch.country;
    if (patch.site !== undefined) dbPatch.site = patch.site;
    if (patch.activityTypes !== undefined) dbPatch.activity_types = patch.activityTypes;
    if (patch.tags !== undefined) dbPatch.tags = patch.tags;
    if (patch.minLogCount !== undefined) dbPatch.min_log_count = patch.minLogCount ?? null;
    if (patch.certificationLevel !== undefined) dbPatch.certification_level = patch.certificationLevel;
    if (patch.mainImageUrl !== undefined) dbPatch.main_image_url = patch.mainImageUrl;
    if (patch.galleryUrls !== undefined) dbPatch.gallery_urls = patch.galleryUrls;
    if (patch.startDate !== undefined) dbPatch.start_date = patch.startDate;
    if (patch.endDate !== undefined) dbPatch.end_date = patch.endDate;
    if (patch.recruitmentDeadline !== undefined) dbPatch.recruitment_deadline = patch.recruitmentDeadline;
    if (patch.basePrice !== undefined) dbPatch.base_price = patch.basePrice;
    if (patch.maxParticipants !== undefined) dbPatch.max_participants = patch.maxParticipants;
    if (patch.minParticipants !== undefined) dbPatch.min_participants = patch.minParticipants;
    if (patch.manualParticipantCount !== undefined) dbPatch.manual_participant_count = patch.manualParticipantCount;
    if (patch.description !== undefined) dbPatch.description = patch.description;
    if (patch.inclusions !== undefined) dbPatch.inclusions = patch.inclusions;
    if (patch.exclusions !== undefined) dbPatch.exclusions = patch.exclusions;
    if (patch.prepNotes !== undefined) dbPatch.prep_notes = patch.prepNotes;
    if (patch.customOptions !== undefined) dbPatch.custom_options = patch.customOptions;
    if (patch.oneOnOneCare !== undefined) dbPatch.one_on_one_care = patch.oneOnOneCare;
    if (patch.meetingPoint !== undefined) dbPatch.meeting_point = patch.meetingPoint;
    if (patch.meetingTime !== undefined) dbPatch.meeting_time = patch.meetingTime;
    if (patch.itineraryDays !== undefined) dbPatch.itinerary_days = patch.itineraryDays;
    if (patch.flightInfo !== undefined) dbPatch.flight_info = patch.flightInfo ?? null;
    if (patch.waterTempC !== undefined) dbPatch.water_temp_c = patch.waterTempC;
    if (patch.visibilityM !== undefined) dbPatch.visibility_m = patch.visibilityM;
    if (patch.divePlan !== undefined) dbPatch.dive_plan = patch.divePlan.trim() || null;
    if (patch.pickupInfo !== undefined) dbPatch.pickup_info = patch.pickupInfo.trim() || null;
    if (patch.onsiteCostNotes !== undefined) dbPatch.onsite_cost_notes = patch.onsiteCostNotes.trim() || null;

    const { error } = await supabase.from("tours").update(dbPatch as never).eq("id", tourId);
    if (error) throw error;

    setTours((prev) => prev.map((t) => (t.id === tourId ? { ...t, ...patch } : t)));
  };

  /**
   * 관리자 — 투어를 정지(즉시 예약 차단 + 검색 노출 제거) 또는 보류(임시 비공개) 처리한다.
   * adminStatus를 undefined로 넘기면 정상 상태로 복귀(재개)시킨다.
   */
  const setTourAdminStatus = async (tourId: string, adminStatus: Tour["adminStatus"]) => {
    let previous: Tour | undefined;
    setTours((prev) => {
      previous = prev.find((t) => t.id === tourId);
      return prev.map((t) => (t.id === tourId ? { ...t, adminStatus } : t));
    });
    const { error } = await supabase.from("tours").update({ admin_status: adminStatus ?? null }).eq("id", tourId);
    if (error) {
      console.error("[setTourAdminStatus] tours 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setTours((prev) => prev.map((t) => (t.id === tourId ? rolledBack : t)));
      }
      throw new Error(
        error.message ? `투어 상태 변경에 실패했습니다: ${error.message}` : "투어 상태 변경에 실패했습니다.",
      );
    }
  };

  /** 강사 본인 — 모집중인 투어를 수동으로 마감(모집 종료) 처리한다. */
  const closeTourRecruiting = async (tourId: string) => {
    let previous: Tour | undefined;
    setTours((prev) => {
      previous = prev.find((t) => t.id === tourId);
      return prev.map((t) => (t.id === tourId ? { ...t, status: "closed" } : t));
    });
    const { error } = await supabase.from("tours").update({ status: "closed" }).eq("id", tourId);
    if (error) {
      console.error("[closeTourRecruiting] tours 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setTours((prev) => prev.map((t) => (t.id === tourId ? rolledBack : t)));
      }
      throw new Error(error.message ? `모집 마감에 실패했습니다: ${error.message}` : "모집 마감에 실패했습니다.");
    }
  };

  /** 관리자 — 투어를 완전히 삭제한다. 예약 기록을 보존해야 하는 투어는 정지 처리를 권장한다. */
  const deleteTour = async (tourId: string) => {
    let previous: Tour | undefined;
    setTours((prev) => {
      previous = prev.find((t) => t.id === tourId);
      return prev.filter((t) => t.id !== tourId);
    });
    const { error } = await supabase.from("tours").delete().eq("id", tourId);
    if (error) {
      console.error("[deleteTour] tours 삭제 실패:", error);
      if (previous) {
        const restored = previous;
        setTours((prev) => [...prev, restored]);
      }
      throw new Error(error.message ? `투어 삭제에 실패했습니다: ${error.message}` : "투어 삭제에 실패했습니다.");
    }
  };

  /** 다이버 본인 — 참가자 대시보드 [더보기] 탭에서 본인 항공/여권 정보를 등록한다. */
  const updateBookingTravelInfo = async (
    bookingId: string,
    input: { flightInfo?: string; passportInfo?: string },
  ) => {
    let previous: Booking | undefined;
    setBookings((prev) => {
      previous = prev.find((b) => b.id === bookingId);
      return prev.map((b) =>
        b.id === bookingId
          ? { ...b, flightInfo: input.flightInfo ?? b.flightInfo, passportInfo: input.passportInfo ?? b.passportInfo }
          : b,
      );
    });
    const { error } = await supabase
      .from("bookings")
      .update({ flight_info: input.flightInfo, passport_info: input.passportInfo })
      .eq("id", bookingId);
    if (error) {
      console.error("[updateBookingTravelInfo] bookings 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setBookings((prev) => prev.map((b) => (b.id === bookingId ? rolledBack : b)));
      }
      throw new Error(
        error.message ? `항공/여권 정보 저장에 실패했습니다: ${error.message}` : "항공/여권 정보 저장에 실패했습니다.",
      );
    }
  };

  /** 다이버 본인 — 마이페이지에서 C-Card/로그수/비상연락처/보험 정보를 갱신한다. */
  const updateDiverProfile = async (
    diverId: string,
    updates: {
      name?: string;
      phone?: string;
      avatarUrl?: string;
      bio?: string;
      birthDate?: string;
      cCardAgency?: string;
      cCardNumber?: string;
      cCardPhotoPath?: string;
      logCount?: number;
      emergencyContactName?: string;
      emergencyContactPhone?: string;
      insuranceInfo?: string;
    },
  ): Promise<void> => {
    // 실패 시 되돌릴 수 있도록 변경 전 값을 기억해둔다.
    let previous: Profile | undefined;
    setDiverProfiles((prev) => {
      previous = prev.find((p) => p.id === diverId);
      return prev.map((p) => (p.id === diverId ? { ...p, ...updates } : p));
    });
    const { error } = await supabase
      .from("profiles")
      .update({
        ...(updates.name !== undefined ? { name: updates.name } : {}),
        ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
        ...(updates.avatarUrl !== undefined ? { avatar_url: updates.avatarUrl } : {}),
        ...(updates.bio !== undefined ? { bio: updates.bio } : {}),
        ...(updates.birthDate !== undefined ? { birth_date: updates.birthDate } : {}),
        ...(updates.cCardAgency !== undefined ? { c_card_agency: updates.cCardAgency } : {}),
        ...(updates.cCardNumber !== undefined ? { c_card_number: updates.cCardNumber } : {}),
        ...(updates.cCardPhotoPath !== undefined ? { c_card_photo_path: updates.cCardPhotoPath } : {}),
        ...(updates.logCount !== undefined ? { log_count: updates.logCount } : {}),
        ...(updates.emergencyContactName !== undefined
          ? { emergency_contact_name: updates.emergencyContactName }
          : {}),
        ...(updates.emergencyContactPhone !== undefined
          ? { emergency_contact_phone: updates.emergencyContactPhone }
          : {}),
        ...(updates.insuranceInfo !== undefined ? { insurance_info: updates.insuranceInfo } : {}),
      })
      .eq("id", diverId);
    if (error) {
      console.error("[updateDiverProfile] profiles 업데이트 실패:", error);
      // 예전에는 여기서 에러를 삼키기만(console.error) 하고 호출부에는 알리지 않았다 — 그래서
      // DB 저장이 실패해도 화면에는 낙관적으로 반영된 값이 그대로 남아있고 "저장되었습니다"
      // 토스트까지 떠서, 사용자는 저장이 안 됐다는 사실을 전혀 알 수 없었다(다음 접속 때
      // 서버의 진짜 값(기존 빈 값)으로 덮어써지면서 "분명 입력했는데 사라졌다"는 문제로
      // 이어졌다). 낙관적으로 반영했던 값을 되돌리고, 에러를 던져 호출부가 실패를
      // 사용자에게 보여줄 수 있게 한다.
      if (previous) {
        const rolledBack = previous;
        setDiverProfiles((prev) => prev.map((p) => (p.id === diverId ? rolledBack : p)));
      }
      throw new Error(
        error.message ? `정보 저장에 실패했습니다: ${error.message}` : "정보 저장에 실패했습니다.",
      );
    }
  };

  const addBooking = async (input: NewBookingInput): Promise<Booking> => {
    // 로그인한 다이버가 같은 투어에 중복으로 예약하는 것을 막는다 (취소된 예약은 제외 — 취소 후 재예약은 허용).
    if (input.diverId) {
      const duplicate = bookings.some(
        (b) => b.tourId === input.tourId && b.diverId === input.diverId && b.status !== "cancelled",
      );
      if (duplicate) {
        throw new Error("이미 이 투어에 예약하셨습니다. 중복으로 예약할 수 없습니다.");
      }
    }
    // 잔여 정원을 초과해서는 예약할 수 없다. (참고: 여기서의 검사는 public_tour_booking_counts
    // 뷰에서 가져온 "이 투어의 전체 확정 인원 수"를 기준으로 한다 — bookings 배열은 RLS 때문에
    // 본인/담당 강사/관리자 예약만 보여서 그걸로 계산하면 다른 사람 예약을 놓치게 된다.
    // 그리고 이 검사도 결국 클라이언트가 마지막으로 받은 값을 기준으로 하므로, 동시에 여러 명이
    // 마지막 한 자리를 두고 경합하는 극단적인 케이스까지 완전히 막지는 못한다 — 완전한 방지는
    // DB 트랜잭션/제약조건이 필요하다.)
    const requestedCount = Math.max(1, input.participantCount ?? 1);
    const targetTour = tours.find((t) => t.id === input.tourId);
    if (targetTour) {
      const confirmedCount = getConfirmedParticipantCount(input.tourId);
      if (confirmedCount + requestedCount > targetTour.maxParticipants) {
        const remaining = Math.max(0, targetTour.maxParticipants - confirmedCount);
        throw new Error(
          remaining > 0
            ? `잔여 정원은 ${remaining}명입니다. 인원 수를 줄여주세요.`
            : "모집 정원이 마감되어 더 이상 예약할 수 없습니다.",
        );
      }
    }
    // bookings RLS 정책(bookings_insert_self: diver_id = auth.uid())상 실제 로그인 사용자의
    // profiles.id가 아니면 어차피 insert가 항상 거부된다. 예전에는 여기서 로컬 전용 가짜
    // "guest-diver-xxxx" id를 만들어 계속 진행시켰는데, 그러면 결제 화면에서 알 수 없는
    // "new row violates row-level security policy" 원본 DB 에러를 그대로 보게 되는 문제가
    // 있었다 — 호출부(Checkout.tsx 등)에서 로그인 여부를 먼저 확인하도록 하고, 여기서는
    // 명확한 에러로 막아 원인을 바로 알 수 있게 한다.
    if (!input.diverId) {
      throw new Error("로그인이 필요합니다. 로그인 후 다시 예약해주세요.");
    }
    const diverId = input.diverId;
    // companions(동반자별 상세 정보)가 있으면 그 이름들을 이어붙여 companion_names를 자동으로
    // 채운다 — 참가자 목록 등 기존 화면은 companion_names 텍스트만 읽어도 계속 동작하고,
    // 각 동반자의 성별/코골이/흡연/음주 등 상세 정보가 필요한 화면은 companions 배열을 쓴다.
    const normalizedCompanions = (input.companions ?? []).map((c, idx) => ({
      ...c,
      name: c.name?.trim() || `동반자 ${idx + 1}`,
    }));
    const derivedCompanionNames =
      normalizedCompanions.length > 0
        ? normalizedCompanions.map((c) => c.name).join(", ")
        : (input.companionNames ?? null);
    const { data, error } = await supabase
      .from("bookings")
      .insert({
        tour_id: input.tourId,
        diver_id: diverId,
        diver_name: input.diverName,
        base_price: input.basePrice,
        options_cost: input.optionsCost,
        selected_options: input.selectedOptions,
        platform_fee: input.platformFee,
        total_paid: input.totalPaid,
        on_site_balance: input.onSiteBalance,
        coupon_code: input.couponCode ?? null,
        discount_amount: input.discountAmount ?? null,
        payment_method: input.paymentMethod,
        gender: input.gender,
        snoring: input.snoring,
        smoking: input.smoking,
        drinking: input.drinking,
        room_note: input.roomNote ?? null,
        participant_count: requestedCount,
        companion_names: derivedCompanionNames,
        companions: normalizedCompanions,
        deposit_status: "paid",
        status: "confirmed",
      })
      .select()
      .single();

    if (error || !data) {
      // 예약 INSERT가 실패했는데도 로컬에만 존재하는 가짜 예약 객체로 조용히
      // 넘어가면, 결제자는 "결제 및 예약 완료" 화면을 보지만 실제로는 DB에
      // 예약이 전혀 남지 않는 심각한 사고로 이어진다(정원에도 반영 안 됨,
      // 강사도 확인 불가). 반드시 에러를 던져서 Checkout.tsx의 handlePay가
      // 결제 실패로 처리하고 사용자에게 알리도록 한다.
      console.error("[addBooking] bookings insert 실패:", error);
      throw new Error(
        error?.message
          ? `예약 저장에 실패했습니다: ${error.message}`
          : "예약 저장에 실패했습니다. 잠시 후 다시 시도해주세요.",
      );
    }
    const booking: Booking = mapBookingRow(data);
    setBookings((prev) => [booking, ...prev]);
    // 방금 예약한 인원만큼 정원 카운트를 즉시 반영한다(낙관적 갱신) — 이어서 뷰를 다시
    // 조회해 실제 DB 값과 어긋나지 않는지도 함께 맞춘다.
    setTourConfirmedCounts((prev) => ({
      ...prev,
      [input.tourId]: (prev[input.tourId] ?? 0) + requestedCount,
    }));
    void fetchTourConfirmedCounts();

    // targetTour(이 함수 앞부분 정원 체크에서 이미 조회에 성공한 투어)를 그대로
    // 재사용한다. 여기서 tours.find()를 다시 호출하면 드물게(정확한 원인은 미상이나,
    // 정원을 꽉 채우는 예약처럼 투어 상태가 막 바뀌는 타이밍과 관련된 것으로 추정)
    // 방금 찾았던 투어를 다시 찾지 못해 정산(payout/invoice) 생성과 강사 실시간 알림
    // 발송이 통째로 에러 없이 조용히 스킵되는 문제가 실사용 중 확인됨
    // (QA 라이브 테스트: 5인 단체예약 17,600,000원 결제 후 payouts/invoices 미생성 확인).
    const tour = targetTour;
    if (tour) {
      const { error: settlementError } = await supabase.rpc("create_booking_settlement", {
        p_booking_id: booking.id,
      });
      if (settlementError) {
        console.error("[addBooking] 정산(payout/invoice) 생성 RPC 실패 (예약은 정상 처리됨):", settlementError);
        // 관리자가 /admin/bookings의 SettlementGapsPanel을 우연히 열어보지 않는 한 아무도
        // 모르고 지나갈 수 있다(실제로 5인 단체예약 17,600,000원 건이 그렇게 방치됐었다) —
        // 실패 즉시 관리자에게 이메일로 알려 방치되지 않게 한다.
        void (async () => {
          const { data: admins } = await supabase.from("profiles").select("id").eq("role", "admin");
          for (const admin of admins ?? []) {
            void sendEmailToProfile(admin.id, {
              subject: "[긴급] 예약 정산 생성 실패",
              body:
                `예약 ID ${booking.id} (${maskName(input.diverName)}, ` +
                `${formatKRW(input.basePrice + input.optionsCost)})의 정산 생성이 실패했습니다.\n` +
                `관리자 페이지 > 예약 관리에서 "정산 재시도"를 눌러주세요.\n\n에러: ${settlementError.message}`,
            });
          }
        })();
      }

      // 트랜잭션이 확정되는 즉시(=예약 생성 시점) 담당 강사에게 실시간 알림을 발행한다.
      void persistInstructorNotification({
        instructorId: tour.instructorId,
        tourId: tour.id,
        bookingId: booking.id,
        tourTitle: tour.title,
        diverName: maskName(input.diverName),
        selectedOptionNames: input.selectedOptions.map((o) => o.name),
        settlementAmount: input.basePrice + input.optionsCost,
        createdAt: new Date().toISOString(),
        type: "new_booking",
      });
      notifyInstructorPush(
        tour.instructorId,
        "신규 투어 예약 완료",
        `${maskName(input.diverName)} 다이버가 ${tour.title} 투어를 예약했습니다.`,
        "/instructor",
      );
    }

    return booking;
  };

  const registerPaidBooking = async (bookingId: string): Promise<Booking> => {
    const { data, error } = await supabase.from("bookings").select("*").eq("id", bookingId).single();
    if (error || !data) throw new Error("결제는 완료됐지만 예약 정보를 불러오지 못했어요. 내 예약에서 확인해 주세요.");
    const booking = mapBookingRow(data);
    setBookings((prev) => (prev.some((b) => b.id === booking.id) ? prev : [booking, ...prev]));
    void fetchTourConfirmedCounts();

    // 정산(payout/invoice) — 서버(verify-payment)가 이미 시도했다면 RPC가 "이미 있음"으로 바로 끝난다(멱등).
    const { error: settlementError } = await supabase.rpc("create_booking_settlement", { p_booking_id: booking.id });
    if (settlementError) console.error("[registerPaidBooking] 정산 생성 RPC 실패 (관리자 정산 재시도 가능):", settlementError);

    const tour = tours.find((t) => t.id === booking.tourId);
    if (tour) {
      void persistInstructorNotification({
        instructorId: tour.instructorId,
        tourId: tour.id,
        bookingId: booking.id,
        tourTitle: tour.title,
        diverName: maskName(booking.diverName),
        selectedOptionNames: booking.selectedOptions.map((o) => o.name),
        settlementAmount: booking.basePrice + booking.optionsCost,
        createdAt: new Date().toISOString(),
        type: "new_booking",
      });
      notifyInstructorPush(
        tour.instructorId,
        "신규 투어 예약 완료",
        `${maskName(booking.diverName)} 다이버가 ${tour.title} 투어를 예약했습니다.`,
        "/instructor",
      );
    }
    return booking;
  };

  /** addBooking 안에서 create_booking_settlement RPC가 실패해 정산이 누락된 예약을 관리자가
   * 다시 시도할 때 사용. 예약은 이미 확정돼 있으므로 손대지 않고 정산 생성만 재시도한다. */
  const retryBookingSettlement = async (bookingId: string) => {
    const { error } = await supabase.rpc("create_booking_settlement", { p_booking_id: bookingId });
    if (error) {
      console.error("[retryBookingSettlement] 정산 재시도 RPC 실패:", error);
      throw new Error(
        error.message ? `정산 재시도에 실패했습니다: ${error.message}` : "정산 재시도에 실패했습니다.",
      );
    }
    const { data, error: fetchError } = await supabase
      .from("payouts_directory")
      .select("*")
      .eq("booking_id", bookingId);
    if (!fetchError && data) {
      setPayouts((prev) => [...prev.filter((p) => p.bookingId !== bookingId), ...data.map(mapPayoutRow)]);
    }
  };

  /**
   * 로그인한 회원의 강사 전환 신청. 승인 전까지 역할은 다이버로 유지되고, 승격은 관리자가 승인할 때
   * DB 트리거(promote_profile_on_instructor_approval)가 처리한다. 반려된 신청자가 다시 내면 기존 행을 갱신한다.
   */
  const submitInstructorApplication = async (input: NewInstructorSignupInput): Promise<InstructorProfile> => {
    const { data: sessionData } = await supabase.auth.getSession();
    const profileId = sessionData.session?.user.id;
    if (!profileId) throw new Error("로그인 후 신청할 수 있어요.");

    const { data: existingRows, error: existingError } = await supabase
      .from("instructors")
      .select("id, verified_status")
      .eq("profile_id", profileId)
      .limit(1);
    if (existingError) throw new Error(`신청 내역을 확인하지 못했습니다: ${existingError.message}`);
    const existing = existingRows?.[0];
    if (existing?.verified_status) throw new Error("이미 승인된 강사 계정입니다.");

    const now = new Date().toISOString();
    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        name: input.name,
        phone: input.phone,
        gender: input.gender,
        pledge_settlement_agreed: input.settlementPledgeAgreed ?? false,
        pledge_settlement_agreed_at: input.settlementPledgeAgreed ? now : null,
        bank_name: input.bankName,
        account_holder: input.accountHolder,
        account_number: input.accountNumber,
        bankbook_file_name: input.bankbookFileName ?? null,
        bankbook_path: input.bankbookPath,
        id_document_path: input.idDocumentPath,
      })
      .eq("id", profileId);
    if (profileError) throw new Error(`정산 정보 저장에 실패했습니다: ${profileError.message}`);

    const instructorId = existing?.id ?? nextId("inst");
    const pledgeSignedAt = input.pledgeSigned ? now : undefined;
    const instructorProfile: InstructorProfile = {
      id: instructorId,
      profileId,
      createdAt: now,
      name: input.name,
      nickname: input.nickname?.trim() || undefined,
      licenseFileNames: input.licenseFileNames,
      licenseFilePaths: input.licenseFilePaths,
      insuranceFilePaths: input.insuranceFilePaths,
      signatureDataUrl: input.signatureDataUrl,
      verified: false,
      pledgeSigned: input.pledgeSigned ?? false,
      pledgeSignedAt,
      pledgeVersion: input.pledgeSigned ? "v1" : undefined,
      businessType: input.businessType,
      businessLicenseFileName: input.businessLicenseFileName,
      businessLicensePath: input.businessLicensePath,
      totalLogs: 0,
      experienceYears: 0,
      completionRate: 0,
      rating: 0,
      penaltyCount: 0,
      bio: input.bio,
    };

    const applicationRow = {
      name: input.name,
      nickname: input.nickname?.trim() || null,
      license_file_names: input.licenseFileNames,
      license_file_paths: input.licenseFilePaths,
      insurance_file_names: input.insuranceFileNames ?? [],
      insurance_file_paths: input.insuranceFilePaths ?? [],
      signature_data_url: input.signatureDataUrl,
      pledge_signed: input.pledgeSigned ?? false,
      pledge_signed_at: pledgeSignedAt,
      pledge_version: input.pledgeSigned ? "v1" : undefined,
      business_type: input.businessType ?? null,
      business_license_file_name: input.businessLicenseFileName ?? null,
      business_license_path: input.businessLicensePath ?? null,
      bio: input.bio,
    };
    const { error: applicationError } = existing
      ? await supabase
          .from("instructors")
          .update({ ...applicationRow, rejected_at: null, rejection_reason: null, bank_verified_at: null, bank_verified_by: null })
          .eq("id", instructorId)
      : await supabase.from("instructors").insert({ ...applicationRow, id: instructorId, profile_id: profileId });
    if (applicationError) throw new Error(`강사 전환 신청에 실패했습니다: ${applicationError.message}`);

    setInstructors((prev) =>
      prev.some((i) => i.id === instructorId)
        ? prev.map((i) =>
            i.id === instructorId
              ? { ...i, ...instructorProfile, rejectedAt: undefined, rejectionReason: undefined, bankVerifiedAt: undefined, bankVerifiedBy: undefined }
              : i,
          )
        : [...prev, instructorProfile],
    );
    return instructorProfile;
  };

  /** 관리자 — 통장 사본의 예금주·계좌와 신분증 이름을 대조했음을 기록한다. 승인의 필수 조건이다. */
  const setInstructorBankVerified = async (instructorId: string, verified: boolean, verifiedBy?: string): Promise<void> => {
    const bankVerifiedAt = verified ? new Date().toISOString() : null;
    const bankVerifiedBy = verified ? (verifiedBy ?? null) : null;
    const { error } = await supabase
      .from("instructors")
      .update({ bank_verified_at: bankVerifiedAt, bank_verified_by: bankVerifiedBy })
      .eq("id", instructorId);
    if (error) throw new Error(`계좌 확인 저장에 실패했습니다: ${error.message}`);
    setInstructors((prev) =>
      prev.map((i) =>
        i.id === instructorId
          ? { ...i, bankVerifiedAt: bankVerifiedAt ?? undefined, bankVerifiedBy: bankVerifiedBy ?? undefined }
          : i,
      ),
    );
  };

  const setInstructorVerified = async (instructorId: string, verified: boolean, verifiedBy?: string): Promise<void> => {
    const verifiedAt = verified ? new Date().toISOString() : undefined;
    const { error } = await supabase
      .from("instructors")
      .update({
        verified_status: verified,
        verified_at: verifiedAt,
        verified_by: verifiedBy,
        // 승인하면 예전에 반려된 이력이 있어도 지워서 깨끗한 상태로 만든다.
        rejected_at: verified ? null : undefined,
        rejection_reason: verified ? null : undefined,
      })
      .eq("id", instructorId);
    if (error) {
      console.error("[setInstructorVerified] instructors 업데이트 실패:", error);
      throw new Error(
        error.message ? `강사 인증 상태 변경에 실패했습니다: ${error.message}` : "강사 인증 상태 변경에 실패했습니다.",
      );
    }
    setInstructors((prev) =>
      prev.map((i) =>
        i.id === instructorId
          ? { ...i, verified, verifiedAt, verifiedBy, rejectedAt: verified ? undefined : i.rejectedAt, rejectionReason: verified ? undefined : i.rejectionReason }
          : i,
      ),
    );
    // 반려(rejectInstructorApplication)는 강사에게 사유를 알려주는데, 승인은 아무 알림도
    // 가지 않아서 강사가 자기가 승인됐는지 앱을 계속 다시 열어봐야만 알 수 있었다 — 투어
    // 등록이 이 승인 여부에 막혀있는 첫 관문이라 누락 영향이 컸다.
    if (verified) {
      void persistInstructorNotification({
        instructorId,
        tourId: "",
        tourTitle: "강사 인증 신청",
        message: "관리자가 강사 인증을 승인했습니다. 이제 투어를 등록하고 예약을 받을 수 있어요!",
        createdAt: verifiedAt ?? new Date().toISOString(),
        type: "application_approved",
      });
      void sendPushToProfile(
        (instructors.find((i) => i.id === instructorId)?.profileId) ?? "",
        {
          title: "강사 인증이 승인되었습니다",
          body: "이제 투어를 등록하고 예약을 받을 수 있어요!",
          url: "/instructor",
        },
      );
    }
  };

  /**
   * 관리자 — 강사 인증 신청을 반려한다. 예전에는 InstructorApplicationQueue에 "인증 승인"
   * 버튼만 있고 반려 기능 자체가 없어서, 대기열에 들어간 강사는 승인하거나 영구히 방치하는
   * 것 외에 관리자가 취할 수 있는 조치가 없었다(#233/#234 회귀 방지). 반려 사유는
   * instructor_notifications에도 기록해 강사 본인 알림 센터에 노출한다.
   */
  const rejectInstructorApplication = async (
    instructorId: string,
    reason: string,
    rejectedBy?: string,
  ): Promise<void> => {
    const rejectedAt = new Date().toISOString();
    const { error } = await supabase
      .from("instructors")
      .update({ rejected_at: rejectedAt, rejection_reason: reason, verified_by: rejectedBy ?? null })
      .eq("id", instructorId);
    if (error) {
      console.error("[rejectInstructorApplication] instructors 업데이트 실패:", error);
      throw new Error("반려 처리에 실패했습니다: " + error.message);
    }
    setInstructors((prev) =>
      prev.map((i) => (i.id === instructorId ? { ...i, rejectedAt, rejectionReason: reason } : i)),
    );
    const instructor = instructors.find((i) => i.id === instructorId);
    if (instructor) {
      void persistInstructorNotification({
        instructorId,
        tourId: "",
        tourTitle: "강사 인증 신청",
        message: reason,
        createdAt: rejectedAt,
        type: "application_rejected",
      });
      // 신청자는 아직 다이버라 강사 알림 센터를 볼 수 없으므로 푸시로도 알린다.
      void sendPushToProfile(instructor.profileId, {
        title: "강사 전환 신청이 반려되었습니다",
        body: reason,
        url: "/mypage",
      });
    }
  };

  /**
   * 관리자 — 강사에게 경고를 주거나(+1) 경고를 해제한다(0으로 초기화).
   * 누적 경고가 5회 이상이 되면 신규 투어 생성 기능이 제한된다 (InstructorConsole.tsx에서 처리).
   * 계정 정지/로그인 차단은 하지 않는다 — QA #39 대응 시 2회 자동 영구정지 로직은 제거함.
   */
  const setInstructorPenalty = async (
    instructorId: string,
    penaltyCount: number,
    reason?: string,
  ): Promise<void> => {
    // 경고를 해제(0회)할 때는 사유도 함께 비운다. 경고를 새로 부여할 때만 사유를 저장한다.
    const penaltyReason = penaltyCount > 0 ? reason : undefined;
    // 호출부(InstructorPublicProfile/AdminInstructorsPage)가 이제 이 함수를 await하고
    // 실패 시 에러 토스트를 보여주도록 고쳐졌으므로, 여기서도 실패를 삼키지 않고 던진다.
    // 낙관적 업데이트는 여전히 하지 않는다 — 실제 DB 반영이 확인된 뒤에만 화면에 반영한다.
    const { error } = await supabase
      .from("instructors")
      .update({ penalty_count: penaltyCount, penalty_reason: penaltyReason ?? null })
      .eq("id", instructorId);
    if (error) {
      console.error("[setInstructorPenalty] instructors 업데이트 실패:", error);
      throw new Error(
        error.message ? `패널티 처리에 실패했습니다: ${error.message}` : "패널티 처리에 실패했습니다.",
      );
    }
    setInstructors((prev) =>
      prev.map((i) => (i.id === instructorId ? { ...i, penaltyCount, penaltyReason } : i)),
    );

    // 새로 경고가 부여될 때(사유가 함께 전달된 경우)만 이력(penalties_log)에 기록한다.
    // 해제/직접 정지처럼 사유 없이 호출되는 경우는 이력에 남기지 않는다.
    if (penaltyReason) {
      const { data, error } = await supabase
        .from("penalties_log")
        .insert({
          instructor_id: instructorId,
          violation_type: "강사 경고",
          description: penaltyReason,
        })
        .select()
        .single();
      if (!error && data) {
        setPenalties((prev) => [mapPenaltyRow(data), ...prev]);
      }
    }
  };

  /**
   * 관리자 — 오적용된 특정 패널티 이력 1건을 정정(취소)한다. 예전에는 "경고 해제" 버튼으로
   * 강사의 경고 횟수를 통째로 0으로 초기화하는 것 외에 방법이 없었고, 이미 penalties_log에
   * 쌓인 이력은 절대 수정/삭제할 수 없었다(#229 회귀 방지). 이 함수는 특정 1건만 voided
   * 처리하고, 아직 취소되지 않은 나머지 경고 수만큼만 penalty_count를 재계산한다.
   */
  const voidPenalty = async (penaltyId: string, instructorId: string): Promise<void> => {
    const { error } = await supabase.from("penalties_log").update({ voided: true }).eq("id", penaltyId);
    if (error) {
      console.error("[voidPenalty] penalties_log 업데이트 실패:", error);
      throw new Error("패널티 이력 정정에 실패했습니다: " + error.message);
    }
    setPenalties((prev) => prev.map((p) => (p.id === penaltyId ? { ...p, voided: true } : p)));

    const remainingCount = penalties.filter(
      (p) => p.instructorId === instructorId && !p.voided && p.id !== penaltyId,
    ).length;
    // instructors.penalty_count는 penalties_log에서 매번 다시 계산하는 값이 아니라 별도로
    // 저장된 값이라, 이 update가 실패하면 되돌리지 않는 한 새로고침해도 계속 어긋난 채로
    // 남는다(위 voided 처리 자체는 이미 성공했으므로 여기서 던지는 에러는 "이력은 정정됐지만
    // 누적 경고 횟수 표시가 갱신되지 않았다"는 뜻이다).
    const { error: countError } = await supabase
      .from("instructors")
      .update({ penalty_count: remainingCount })
      .eq("id", instructorId);
    if (countError) {
      console.error("[voidPenalty] instructors.penalty_count 업데이트 실패:", countError);
      throw new Error("이력은 정정됐지만 누적 경고 횟수 갱신에 실패했습니다: " + countError.message);
    }
    setInstructors((prev) =>
      prev.map((i) => (i.id === instructorId ? { ...i, penaltyCount: remainingCount } : i)),
    );
  };

  const updateInstructorProfile = async (
    instructorId: string,
    updates: {
      name?: string;
      nickname?: string;
      phone?: string;
      agency?: string;
      level?: string;
      totalLogs?: number;
      experienceYears?: number;
      bio?: string;
      licenseFileNames?: string[];
      avatarUrl?: string;
      languages?: string[];
      specialtyTags?: string[];
      teachingPhilosophy?: string;
      favoriteDiving?: string;
      snsInstagram?: string;
      snsYoutube?: string;
      snsFacebook?: string;
      snsBlog?: string;
      snsHomepage?: string;
      /** 마이페이지에서 본인이 사업자 유형을 신고/정정할 때 사용 (정산 원천징수 계산에 반영됨). */
      businessType?: InstructorBusinessType;
      businessLicenseFileName?: string;
      businessLicensePath?: string;
    },
  ): Promise<void> => {
    const instructor = instructors.find((i) => i.id === instructorId);

    // instructors 테이블: 이름/소속/레벨/로그수/자기소개/자격증 파일명/프로필 사진 갱신
    // 예전엔 이 두 update 호출 다 에러를 전혀 확인하지 않고 항상 로컬 상태를 낙관적으로
    // 반영해서, 저장이 실패해도 "저장되었습니다"로 보이다가 새로고침하면 원래 값으로
    // 돌아가는 문제가 있었다(다이버 쪽 updateDiverProfile은 이미 이렇게 고쳐져 있었는데
    // 강사 쪽은 빠져 있었다). 실패하면 로컬 상태를 건드리지 않고 에러를 던진다.
    const { error: instructorUpdateError } = await supabase
      .from("instructors")
      .update({
        ...(updates.name !== undefined ? { name: updates.name } : {}),
        ...(updates.nickname !== undefined ? { nickname: updates.nickname || null } : {}),
        ...(updates.agency !== undefined ? { agency: updates.agency } : {}),
        ...(updates.level !== undefined ? { level: updates.level } : {}),
        ...(updates.totalLogs !== undefined ? { total_logs: updates.totalLogs } : {}),
        ...(updates.experienceYears !== undefined ? { experience_years: updates.experienceYears } : {}),
        ...(updates.bio !== undefined ? { bio: updates.bio } : {}),
        ...(updates.licenseFileNames !== undefined ? { license_file_names: updates.licenseFileNames } : {}),
        ...(updates.avatarUrl !== undefined ? { avatar_url: updates.avatarUrl } : {}),
        ...(updates.languages !== undefined ? { languages: updates.languages } : {}),
        ...(updates.specialtyTags !== undefined ? { specialty_tags: updates.specialtyTags } : {}),
        ...(updates.teachingPhilosophy !== undefined ? { teaching_philosophy: updates.teachingPhilosophy } : {}),
        ...(updates.favoriteDiving !== undefined ? { favorite_diving: updates.favoriteDiving } : {}),
        ...(updates.snsInstagram !== undefined ? { sns_instagram: updates.snsInstagram } : {}),
        ...(updates.snsYoutube !== undefined ? { sns_youtube: updates.snsYoutube } : {}),
        ...(updates.snsFacebook !== undefined ? { sns_facebook: updates.snsFacebook } : {}),
        ...(updates.snsBlog !== undefined ? { sns_blog: updates.snsBlog } : {}),
        ...(updates.snsHomepage !== undefined ? { sns_homepage: updates.snsHomepage } : {}),
        ...(updates.businessType !== undefined ? { business_type: updates.businessType } : {}),
        ...(updates.businessLicenseFileName !== undefined
          ? { business_license_file_name: updates.businessLicenseFileName }
          : {}),
        ...(updates.businessLicensePath !== undefined ? { business_license_path: updates.businessLicensePath } : {}),
        // 인증된 강사가 등록증을 새로 내면 관리자 승인 큐에 "수정요청"으로 다시 띄운다.
        ...(updates.businessLicensePath !== undefined && instructor?.verified ? { documents_pending_review: true } : {}),
      })
      .eq("id", instructorId);
    if (instructorUpdateError) {
      console.error("[updateInstructorProfile] instructors 업데이트 실패:", instructorUpdateError);
      throw new Error(
        instructorUpdateError.message
          ? `프로필 저장에 실패했습니다: ${instructorUpdateError.message}`
          : "프로필 저장에 실패했습니다.",
      );
    }

    setInstructors((prev) =>
      prev.map((i) =>
        i.id === instructorId
          ? {
              ...i,
              ...(updates.name !== undefined ? { name: updates.name } : {}),
              ...(updates.nickname !== undefined ? { nickname: updates.nickname || undefined } : {}),
              ...(updates.agency !== undefined ? { agency: updates.agency } : {}),
              ...(updates.level !== undefined ? { level: updates.level } : {}),
              ...(updates.totalLogs !== undefined ? { totalLogs: updates.totalLogs } : {}),
              ...(updates.experienceYears !== undefined ? { experienceYears: updates.experienceYears } : {}),
              ...(updates.bio !== undefined ? { bio: updates.bio } : {}),
              ...(updates.licenseFileNames !== undefined ? { licenseFileNames: updates.licenseFileNames } : {}),
              ...(updates.avatarUrl !== undefined ? { avatarUrl: updates.avatarUrl } : {}),
              ...(updates.languages !== undefined ? { languages: updates.languages } : {}),
              ...(updates.specialtyTags !== undefined ? { specialtyTags: updates.specialtyTags } : {}),
              ...(updates.teachingPhilosophy !== undefined ? { teachingPhilosophy: updates.teachingPhilosophy } : {}),
              ...(updates.favoriteDiving !== undefined ? { favoriteDiving: updates.favoriteDiving } : {}),
              ...(updates.snsInstagram !== undefined ? { snsInstagram: updates.snsInstagram } : {}),
              ...(updates.snsYoutube !== undefined ? { snsYoutube: updates.snsYoutube } : {}),
              ...(updates.snsFacebook !== undefined ? { snsFacebook: updates.snsFacebook } : {}),
              ...(updates.snsBlog !== undefined ? { snsBlog: updates.snsBlog } : {}),
              ...(updates.snsHomepage !== undefined ? { snsHomepage: updates.snsHomepage } : {}),
              ...(updates.businessType !== undefined ? { businessType: updates.businessType } : {}),
              ...(updates.businessLicenseFileName !== undefined
                ? { businessLicenseFileName: updates.businessLicenseFileName }
                : {}),
              ...(updates.businessLicensePath !== undefined ? { businessLicensePath: updates.businessLicensePath } : {}),
              ...(updates.businessLicensePath !== undefined && i.verified ? { documentsPendingReview: true } : {}),
            }
          : i,
      ),
    );

    // profiles 테이블: 이름/연락처 갱신 (instructors.profile_id로 연결된 row)
    if (instructor?.profileId && (updates.name !== undefined || updates.phone !== undefined)) {
      const { error: profileUpdateError } = await supabase
        .from("profiles")
        .update({
          ...(updates.name !== undefined ? { name: updates.name } : {}),
          ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
        })
        .eq("id", instructor.profileId);
      if (profileUpdateError) {
        console.error("[updateInstructorProfile] profiles 업데이트 실패:", profileUpdateError);
        throw new Error(
          profileUpdateError.message
            ? `프로필 저장에 실패했습니다: ${profileUpdateError.message}`
            : "프로필 저장에 실패했습니다.",
        );
      }

      setInstructorProfiles((prev) =>
        prev.map((p) =>
          p.id === instructor.profileId
            ? {
                ...p,
                ...(updates.name !== undefined ? { name: updates.name } : {}),
                ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
              }
            : p,
        ),
      );
    }
  };

  /**
   * 강사 — 이미 인증된 상태에서 마이페이지를 통해 신분증/자격증/통장사본 등 제출 서류나
   * 정산 계좌 정보를 수정(재제출)한다. 예전에는 이 화면의 "강사 자격증 서류" 수정 UI가
   * 실제로는 파일을 업로드하지 않고 파일명만 저장하는 반쪽짜리 기능이었고(#84와 동일한
   * 유형의 버그), 신분증/통장사본은 애초에 마이페이지에서 수정할 방법 자체가 없었다.
   * 여기서 실제로 업로드된 새 storage 경로들을 받아 profiles/instructors 테이블에
   * 반영하고, instructors.documents_pending_review를 true로 세워 관리자가 변경 사실을
   * 알아채고 다시 확인할 수 있게 한다(관리자 강사 승인 큐에 "수정요청" 버튼으로 재노출됨).
   */
  const submitInstructorDocumentCorrection = async (
    instructorId: string,
    updates: {
      idDocumentPath?: string;
      bankbookPath?: string;
      bankbookFileName?: string;
      licenseFileNames?: string[];
      licenseFilePaths?: string[];
      bankName?: string;
      accountHolder?: string;
      accountNumber?: string;
    },
  ): Promise<void> => {
    const instructor = instructors.find((i) => i.id === instructorId);
    if (!instructor?.profileId) {
      throw new Error("강사 프로필 정보를 찾을 수 없습니다.");
    }

    const hasInstructorFieldChange =
      updates.licenseFileNames !== undefined || updates.licenseFilePaths !== undefined;
    const hasProfileFieldChange =
      updates.idDocumentPath !== undefined ||
      updates.bankbookPath !== undefined ||
      updates.bankbookFileName !== undefined ||
      updates.bankName !== undefined ||
      updates.accountHolder !== undefined ||
      updates.accountNumber !== undefined;

    if (hasInstructorFieldChange) {
      const { error: instructorError } = await supabase
        .from("instructors")
        .update({
          ...(updates.licenseFileNames !== undefined ? { license_file_names: updates.licenseFileNames } : {}),
          ...(updates.licenseFilePaths !== undefined ? { license_file_paths: updates.licenseFilePaths } : {}),
          documents_pending_review: true,
        })
        .eq("id", instructorId);
      if (instructorError) {
        console.error("[submitInstructorDocumentCorrection] instructors 업데이트 실패:", instructorError);
        throw new Error("자격증 서류 저장에 실패했습니다: " + instructorError.message);
      }
    } else {
      // 자격증 파일 변경이 없어도 신분증/통장사본/계좌정보만 바뀌었다면 여전히
      // "수정요청" 상태로 표시되어야 하므로 플래그만 갱신한다.
      const { error: flagError } = await supabase
        .from("instructors")
        .update({ documents_pending_review: true })
        .eq("id", instructorId);
      if (flagError) {
        console.error("[submitInstructorDocumentCorrection] documents_pending_review 갱신 실패:", flagError);
        throw new Error("서류 수정요청 처리에 실패했습니다: " + flagError.message);
      }
    }

    setInstructors((prev) =>
      prev.map((i) =>
        i.id === instructorId
          ? {
              ...i,
              ...(updates.licenseFileNames !== undefined ? { licenseFileNames: updates.licenseFileNames } : {}),
              ...(updates.licenseFilePaths !== undefined ? { licenseFilePaths: updates.licenseFilePaths } : {}),
              documentsPendingReview: true,
            }
          : i,
      ),
    );

    if (hasProfileFieldChange) {
      const { error: profileError } = await supabase
        .from("profiles")
        .update({
          ...(updates.idDocumentPath !== undefined ? { id_document_path: updates.idDocumentPath } : {}),
          ...(updates.bankbookPath !== undefined ? { bankbook_path: updates.bankbookPath } : {}),
          ...(updates.bankbookFileName !== undefined ? { bankbook_file_name: updates.bankbookFileName } : {}),
          ...(updates.bankName !== undefined ? { bank_name: updates.bankName } : {}),
          ...(updates.accountHolder !== undefined ? { account_holder: updates.accountHolder } : {}),
          ...(updates.accountNumber !== undefined ? { account_number: updates.accountNumber } : {}),
        })
        .eq("id", instructor.profileId);
      if (profileError) {
        console.error("[submitInstructorDocumentCorrection] profiles 업데이트 실패:", profileError);
        throw new Error("제출 서류 저장에 실패했습니다: " + profileError.message);
      }

      setInstructorProfiles((prev) =>
        prev.map((p) =>
          p.id === instructor.profileId
            ? {
                ...p,
                ...(updates.idDocumentPath !== undefined ? { idDocumentPath: updates.idDocumentPath } : {}),
                ...(updates.bankbookPath !== undefined ? { bankbookPath: updates.bankbookPath } : {}),
                ...(updates.bankbookFileName !== undefined ? { bankbookFileName: updates.bankbookFileName } : {}),
                ...(updates.bankName !== undefined ? { bankName: updates.bankName } : {}),
                ...(updates.accountHolder !== undefined ? { accountHolder: updates.accountHolder } : {}),
                ...(updates.accountNumber !== undefined ? { accountNumber: updates.accountNumber } : {}),
              }
            : p,
        ),
      );
    }
  };

  /**
   * 관리자 — 강사가 마이페이지에서 제출한 서류 수정요청을 확인 완료 처리한다.
   * documents_pending_review를 false로 되돌려 승인 큐에서 다시 사라지게 하고,
   * 강사 알림 센터에 확인 완료 사실을 남긴다.
   */
  const clearInstructorDocumentReview = async (instructorId: string): Promise<void> => {
    const { error } = await supabase
      .from("instructors")
      .update({ documents_pending_review: false })
      .eq("id", instructorId);
    if (error) {
      console.error("[clearInstructorDocumentReview] instructors 업데이트 실패:", error);
      throw new Error("수정요청 확인 처리에 실패했습니다: " + error.message);
    }
    setInstructors((prev) =>
      prev.map((i) => (i.id === instructorId ? { ...i, documentsPendingReview: false } : i)),
    );
    void persistInstructorNotification({
      instructorId,
      tourId: "",
      tourTitle: "제출 서류 확인",
      message: "제출하신 수정 서류를 관리자가 확인했습니다.",
      createdAt: new Date().toISOString(),
      type: "document_review_completed",
    });
  };


  const addDiverSignup = (input: NewDiverSignupInput): Profile => {
    const profile: Profile = {
      id: nextId("diver"),
      role: "diver",
      name: input.name,
      phone: input.phone,
      gender: input.gender,
      status: "active",
      createdAt: new Date().toISOString(),
      snoring: false,
      smoking: false,
    };
    setDiverProfiles((prev) => [...prev, profile]);
    return profile;
  };

  // 다이버 회원가입(DiverSignupForm)은 Supabase `profiles` 테이블에 직접 insert하기 때문에
  // 이 훅의 diverProfiles 로컬 상태에는 반영되지 않는다. 가입 직후 새로고침 없이도
  // 마이페이지 등에서 방금 입력한 정보(C-Card/비상연락처/보험 등)가 바로 보이도록,
  // 가입 성공 시 이 함수로 새 프로필을 로컬 상태에도 즉시 반영한다.
  const registerDiverProfile = (profile: Profile) => {
    setDiverProfiles((prev) =>
      prev.some((p) => p.id === profile.id) ? prev.map((p) => (p.id === profile.id ? profile : p)) : [...prev, profile],
    );
  };

  const setProfileStatus = async (profileId: string, status: Profile["status"]): Promise<void> => {
    let previousDiver: Profile | undefined;
    let previousInstructor: Profile | undefined;
    setDiverProfiles((prev) => {
      previousDiver = prev.find((p) => p.id === profileId);
      return prev.map((p) => (p.id === profileId ? { ...p, status } : p));
    });
    setInstructorProfiles((prev) => {
      previousInstructor = prev.find((p) => p.id === profileId);
      return prev.map((p) => (p.id === profileId ? { ...p, status } : p));
    });
    // profiles.status는 컬럼 권한이 회수돼 있어(마이그레이션 20260813120000) 일반 UPDATE로는
    // 절대 못 바꾸고 반드시 이 RPC(내부에서 is_admin() 확인)를 통해야 한다 — 예전엔 여기서
    // .from("profiles").update({status})를 직접 호출했는데, profiles_update_own RLS가
    // 본인 row만 허용해서 관리자가 "다른" 사용자를 정지 처리하면 항상 조용히 실패하고 있었다.
    // 예전엔 이 함수 자체가 동기 함수라 호출부가 기다리지 않고 곧바로 성공 토스트를 띄웠는데,
    // 그러면 이 RPC가 실패해도 사용자는 성공했다고 오해했다. await 가능한 함수로 바꾸고
    // 실패 시 낙관적으로 바꾼 상태를 되돌린 뒤 에러를 던져 호출부가 실패를 알 수 있게 한다.
    const { error } = await supabase.rpc("admin_set_profile_status", { p_profile_id: profileId, p_status: status });
    if (error) {
      console.error("[setProfileStatus] admin_set_profile_status RPC 실패:", error);
      if (previousDiver) {
        const rolledBack = previousDiver;
        setDiverProfiles((prev) => prev.map((p) => (p.id === profileId ? rolledBack : p)));
      }
      if (previousInstructor) {
        const rolledBack = previousInstructor;
        setInstructorProfiles((prev) => prev.map((p) => (p.id === profileId ? rolledBack : p)));
      }
      throw new Error(
        error.message ? `회원 상태 변경에 실패했습니다: ${error.message}` : "회원 상태 변경에 실패했습니다.",
      );
    }
  };

  /**
   * 관리자 — 정산 상태를 변경한다(즉시 승인/보류/보류 해제). 예전엔 RPC가 실패해도
   * 낙관적으로 바꾼 상태를 되돌리지 않고 console.error만 남겨서, 실제로는 정산이 안 됐는데도
   * 화면엔 "정산 완료"로 계속 남아있는(새로고침 전까지 아무도 못 알아채는) 문제가 있었다.
   * 실패 시 되돌리고 에러를 던져 호출부가 실패를 알 수 있게 한다.
   */
  const setPayoutStatus = async (payoutId: string, status: Payout["status"]) => {
    let previous: Payout | undefined;
    setPayouts((prev) => {
      previous = prev.find((p) => p.id === payoutId);
      return prev.map((p) => (p.id === payoutId ? { ...p, status } : p));
    });
    const { error } = await supabase.rpc("admin_set_payout_status", { p_payout_id: payoutId, p_status: status });
    if (error) {
      console.error("[setPayoutStatus] 정산 상태 변경 RPC 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setPayouts((prev) => prev.map((p) => (p.id === payoutId ? rolledBack : p)));
      }
      throw new Error(
        error.message ? `정산 상태 변경에 실패했습니다: ${error.message}` : "정산 상태 변경에 실패했습니다.",
      );
    }
  };

  const addReport = async (input: Omit<Report, "id" | "createdAt" | "status">) => {
    const { data, error } = await supabase
      .from("reports")
      .insert({
        target_type: input.targetType,
        target_id: input.targetId,
        target_name: input.targetName,
        violation_type: input.violationType,
        description: input.description,
      })
      .select()
      .single();

    if (error || !data) {
      // addSupportTicket/addBooking과 동일한 이유로, 실패 시 로컬 전용 가짜 신고 객체로
      // 조용히 넘어가지 않고 명확히 에러를 던진다 — 그래야 신고자가 실패를 알고 재시도할 수 있다.
      console.error("[addReport] reports insert 실패:", error);
      throw new Error(
        error?.message ? `신고 접수에 실패했습니다: ${error.message}` : "신고 접수에 실패했습니다. 잠시 후 다시 시도해주세요.",
      );
    }
    const report: Report = mapReportRow(data);
    setReports((prev) => [report, ...prev]);
  };

  const resolveReport = async (reportId: string) => {
    let previous: Report | undefined;
    setReports((prev) => {
      previous = prev.find((r) => r.id === reportId);
      return prev.map((r) => (r.id === reportId ? { ...r, status: "resolved" } : r));
    });
    const { error } = await supabase.from("reports").update({ status: "resolved" }).eq("id", reportId);
    if (error) {
      console.error("[resolveReport] reports 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setReports((prev) => prev.map((r) => (r.id === reportId ? rolledBack : r)));
      }
      throw new Error(error.message ? `신고 처리에 실패했습니다: ${error.message}` : "신고 처리에 실패했습니다.");
    }
  };

  const addChatMessage = async (input: Omit<ChatMessage, "id" | "createdAt">) => {
    // realtime 구독이 로컬 state를 갱신하므로 여기서는 insert만 수행한다 (낙관적 업데이트 없음).
    // 예전에는 이 insert가 실패해도 아무 표시가 없어서, 사용자가 메시지를 보냈다고 생각했지만
    // 실제로는 상대방 화면에 영원히 나타나지 않는 문제가 있었다(입력창은 이미 비워진 뒤라
    // 재전송할 내용도 못 찾음). 에러를 던져 ChatThread가 실패를 알리고 입력값을 복구할 수
    // 있게 한다.
    const { error } = await supabase.from("chat_messages").insert({
      tour_id: input.tourId,
      sender_profile_id: input.senderProfileId,
      sender_name: input.senderName,
      sender_role: input.senderRole,
      body: input.body,
    });
    if (error) {
      console.error("[addChatMessage] chat_messages insert 실패:", error);
      throw new Error(
        error.message ? `메시지 전송에 실패했습니다: ${error.message}` : "메시지 전송에 실패했습니다.",
      );
    }
  };

  // ── 투어 정산 가계부 ─────────────────────────────────────────────
  const getTourSettlement = (tourId: string): TourSettlement | undefined =>
    tourSettlements.find((s) => s.tourId === tourId);

  const getSettlementConfirmations = (tourId: string): SettlementConfirmation[] =>
    settlementConfirmations.filter((c) => c.tourId === tourId);

  /** 강사 — 일자별 지출/인원 내역을 저장한다(마감 전에만). realtime 구독이 로컬 state를 갱신한다. */
  const saveTourSettlement = async (tourId: string, entries: SettlementDayEntry[]) => {
    const { error } = await supabase
      .from("tour_settlements")
      .upsert({ tour_id: tourId, entries, updated_at: new Date().toISOString() }, { onConflict: "tour_id" });
    if (error) {
      console.error("[saveTourSettlement] upsert 실패:", error);
      throw new Error(error.message ? `정산 내역 저장에 실패했습니다: ${error.message}` : "정산 내역 저장에 실패했습니다.");
    }
  };

  /** 강사 — 정산을 마감(잠금)한다. 이 시점부터 다이버 "정산 확인" 단계가 시작된다. */
  const finalizeTourSettlement = async (tourId: string, entries: SettlementDayEntry[]) => {
    const { error } = await supabase
      .from("tour_settlements")
      .upsert(
        { tour_id: tourId, entries, instructor_settled_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { onConflict: "tour_id" },
      );
    if (error) {
      console.error("[finalizeTourSettlement] upsert 실패:", error);
      throw new Error(error.message ? `정산 완료 처리에 실패했습니다: ${error.message}` : "정산 완료 처리에 실패했습니다.");
    }
  };

  /** 강사 — 마감을 되돌린다(다이버 확인 기록도 함께 삭제). */
  const reopenTourSettlement = async (tourId: string) => {
    const { error } = await supabase
      .from("tour_settlements")
      .update({ instructor_settled_at: null, updated_at: new Date().toISOString() })
      .eq("tour_id", tourId);
    if (error) {
      console.error("[reopenTourSettlement] update 실패:", error);
      throw new Error(error.message ? `정산 재개에 실패했습니다: ${error.message}` : "정산 재개에 실패했습니다.");
    }
    // 다른 참가자의 확인 기록은 RLS(tsc_delete_own: diver_id = auth.uid())상 강사가 직접 지울 수 없어
    // 이 호출은 사실상 0건 삭제된다. 대신 재마감 시 instructor_settled_at이 새 시각으로 바뀌고,
    // chatDeletionCutoffMs / TourSettlementTab이 "instructor_settled_at 이후의 확인"만 유효로 치기 때문에
    // 재개 후에는 참가자가 다시 "정산 확인"을 눌러야 타이머가 작동한다(재삽입 시 confirmed_at 갱신).
    const { error: delError } = await supabase
      .from("tour_settlement_confirmations")
      .delete()
      .eq("tour_id", tourId);
    if (delError) console.error("[reopenTourSettlement] 확인 기록 삭제 실패:", delError);
  };

  /** 다이버 — 정산 내용을 확인 처리한다. */
  const confirmSettlement = async (tourId: string) => {
    if (!profile?.id) throw new Error("로그인이 필요합니다.");
    // upsert(onConflict) 대신 "본인 행 삭제 후 재삽입"으로 처리한다:
    //  1) tour_settlement_confirmations에는 UPDATE 정책이 없어서 upsert의 ON CONFLICT DO UPDATE가 RLS에 막힌다.
    //  2) 강사가 "정산 재개"한 뒤 다시 확인할 때 confirmed_at이 새 시각으로 갱신돼야
    //     stale 확인 기록으로 48시간 타이머가 조기 작동하는 것을 막을 수 있다.
    await supabase.from("tour_settlement_confirmations").delete().eq("tour_id", tourId).eq("diver_id", profile.id);
    const { error } = await supabase
      .from("tour_settlement_confirmations")
      .insert({ tour_id: tourId, diver_id: profile.id });
    if (error) {
      console.error("[confirmSettlement] insert 실패:", error);
      throw new Error(error.message ? `정산 확인에 실패했습니다: ${error.message}` : "정산 확인에 실패했습니다.");
    }
  };

  /** 다이버 — 정산 확인을 취소한다. */
  const unconfirmSettlement = async (tourId: string) => {
    if (!profile?.id) return;
    const { error } = await supabase
      .from("tour_settlement_confirmations")
      .delete()
      .eq("tour_id", tourId)
      .eq("diver_id", profile.id);
    if (error) {
      console.error("[unconfirmSettlement] delete 실패:", error);
      throw new Error(error.message ? `정산 확인 취소에 실패했습니다: ${error.message}` : "정산 확인 취소에 실패했습니다.");
    }
  };

  // 찜 토글: 로컬 상태는 즉시 반영(낙관적 업데이트)하고, 로그인 상태면 서버에도 반영한다.
  // 게스트는 localStorage에만 남고, 로그인 시 위 useEffect가 서버로 업로드해준다.
  const toggleBookmark = (tourId: string) => {
    const wasBookmarked = bookmarkedTourIds.includes(tourId);
    setBookmarkedTourIds((prev) => (wasBookmarked ? prev.filter((id) => id !== tourId) : [...prev, tourId]));
    if (!profile?.id) return;
    // supabase-js의 쿼리 빌더는 lazy thenable이라 .then()/await 없이 그냥 버리면(void) 실제
    // fetch가 나가지 않는다 — 반드시 await/then으로 실행해야 한다.
    const query = wasBookmarked
      ? supabase.from("favorites").delete().eq("profile_id", profile.id).eq("target_type", "tour").eq("target_id", tourId)
      : supabase.from("favorites").insert({ profile_id: profile.id, target_type: "tour", target_id: tourId });
    query.then(({ error }) => {
      if (error) console.error("[toggleBookmark] 서버 반영 실패:", error.message);
    });
  };

  const isBookmarked = (tourId: string) => bookmarkedTourIds.includes(tourId);

  const toggleInstructorBookmark = (instructorId: string) => {
    const wasBookmarked = bookmarkedInstructorIds.includes(instructorId);
    setBookmarkedInstructorIds((prev) =>
      wasBookmarked ? prev.filter((id) => id !== instructorId) : [...prev, instructorId],
    );
    if (!profile?.id) return;
    const query = wasBookmarked
      ? supabase.from("favorites").delete().eq("profile_id", profile.id).eq("target_type", "instructor").eq("target_id", instructorId)
      : supabase.from("favorites").insert({ profile_id: profile.id, target_type: "instructor", target_id: instructorId });
    query.then(({ error }) => {
      if (error) console.error("[toggleInstructorBookmark] 서버 반영 실패:", error.message);
    });
  };

  const isInstructorBookmarked = (instructorId: string) => bookmarkedInstructorIds.includes(instructorId);

  const addInquiry = async (input: NewInquiryInput): Promise<Inquiry> => {
    const { data, error } = await supabase
      .from("inquiries")
      .insert({
        tour_id: input.tourId,
        booking_id: input.bookingId,
        diver_id: input.diverId,
        category: input.category,
        message: input.message,
      })
      .select()
      .single();

    if (error || !data) {
      // 예전에는 실패해도 로컬 전용 가짜 문의로 조용히 넘어가서, 사용자는 "문의가
      // 접수되었습니다" 성공 토스트를 보지만 실제로는 담당자에게 전달되지 않는 문제가
      // 있었다. 명확히 에러를 던져 InquiryDialog가 실패로 처리하도록 한다.
      console.error("[addInquiry] inquiries insert 실패:", error);
      throw new Error(
        error?.message ? `문의 접수에 실패했습니다: ${error.message}` : "문의 접수에 실패했습니다. 잠시 후 다시 시도해주세요.",
      );
    }
    const inquiry: Inquiry = mapInquiryRow(data);
    setInquiries((prev) => [inquiry, ...prev]);
    return inquiry;
  };

  const addReview = async (input: NewReviewInput): Promise<Review> => {
    const { data, error } = await supabase
      .from("reviews")
      .insert({
        tour_id: input.tourId,
        booking_id: input.bookingId,
        diver_id: input.diverId,
        instructor_id: input.instructorId,
        rating: input.rating,
        title: input.title,
        comment: input.comment,
        category_ratings: input.categoryRatings,
        photos: input.photos ?? [],
        video_url: input.videoUrl,
        visibility: input.visibility ?? "public",
      })
      .select()
      .single();

    if (error || !data) {
      // 예전에는 실패해도 로컬 전용 가짜 후기로 조용히 넘어가서, 작성자에게는 "등록됨"으로
      // 보이지만 새로고침하면 사라지고 다른 사용자/강사에게는 애초에 노출되지 않는 문제가
      // 있었다. 명확히 에러를 던져 ReviewDialog가 실패로 처리하도록 한다(캐치 로직 이미 존재).
      console.error("[addReview] reviews insert 실패:", error);
      throw new Error(
        error?.message ? `후기 등록에 실패했습니다: ${error.message}` : "후기 등록에 실패했습니다. 잠시 후 다시 시도해주세요.",
      );
    }
    const review: Review = mapReviewRow(data);
    setReviews((prev) => [review, ...prev]);

    if (input.instructorId) {
      const tour = tours.find((t) => t.id === input.tourId);
      const diver = diverProfiles.find((d) => d.id === input.diverId);
      const createdAt = new Date().toISOString();
      void persistInstructorNotification({
        instructorId: input.instructorId,
        tourId: input.tourId,
        tourTitle: tour?.title ?? "투어",
        diverName: diver?.name ? maskName(diver.name) : undefined,
        message: `별점 ${input.rating}점 후기가 등록되었습니다.${input.comment ? ` "${input.comment.slice(0, 60)}"` : ""}`,
        createdAt,
        type: "new_review",
      });
      notifyInstructorPush(
        input.instructorId,
        "새 후기가 등록되었습니다",
        `${tour?.title ?? "투어"} - 별점 ${input.rating}점`,
        `/tour/${input.tourId}`,
      );
    }
    return review;
  };

  const getReviewByBookingId = (bookingId: string) =>
    reviews.find((r) => r.bookingId === bookingId);

  const getReviewsByTourId = (tourId: string) =>
    reviews.filter((r) => r.tourId === tourId && !r.deleted);

  const getReviewsByInstructorId = (instructorId: string) =>
    reviews.filter((r) => r.instructorId === instructorId && !r.deleted);

  const reportReview = async (reviewId: string) => {
    const reportedReview = reviews.find((r) => r.id === reviewId);
    setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, reported: true } : r)));
    // 신고자가 이 리뷰의 작성자가 아니므로(RLS 보안 강화 1단계 batch96 참고) 일반 update
    // 대신 reported 필드만 안전하게 켜주는 report_review() RPC를 쓴다.
    const { error } = await supabase.rpc("report_review", { p_review_id: reviewId });
    if (!error && reportedReview) {
      // 신고 큐(ReviewModerationQueue)를 관리자가 직접 열어보기 전까지는 신고가 접수됐는지
      // 알 방법이 없었다 — 전원에게 이메일로 알린다(관리자용 알림벨이 따로 없음).
      void (async () => {
        const { data: admins } = await supabase.from("profiles").select("id").eq("role", "admin");
        for (const admin of admins ?? []) {
          void sendEmailToProfile(admin.id, {
            subject: "[신고 접수] 후기가 신고되었습니다",
            body: `후기가 신고 접수되었습니다.\n\n별점: ${reportedReview.rating}점\n내용: ${reportedReview.comment || "(내용 없음)"}\n\n관리자 페이지 > 후기 관리에서 확인해주세요.`,
          });
        }
      })();
    }
    if (error) {
      console.error("[reportReview] 리뷰 신고 처리 실패:", error);
      // 예전에는 여기서 에러를 삼키기만 하고 호출부(ReviewList)에는 전혀 알리지 않아서,
      // 신고 RPC가 실패해도(예: 네트워크 오류) 화면에는 항상 "신고 접수되었습니다" 토스트가
      // 뜨고 낙관적으로 반영된 reported 상태가 그대로 남아있었다. 낙관적 업데이트를
      // 되돌리고 에러를 던져 호출부가 실패를 사용자에게 보여줄 수 있게 한다.
      setReviews((prev) => prev.map((r) => (r.id === reviewId ? { ...r, reported: false } : r)));
      throw error;
    }
  };

  /** 담당 강사가 자신의 투어에 달린 후기에 답글을 작성/수정한다. */
  const replyToReview = async (reviewId: string, reply: string) => {
    const replyAt = new Date().toISOString();
    let previous: Review | undefined;
    setReviews((prev) => {
      previous = prev.find((r) => r.id === reviewId);
      return prev.map((r) => (r.id === reviewId ? { ...r, instructorReply: reply, instructorReplyAt: replyAt } : r));
    });
    const { error } = await supabase
      .from("reviews")
      .update({ instructor_reply: reply, instructor_reply_at: replyAt })
      .eq("id", reviewId);
    if (error) {
      console.error("[replyToReview] reviews 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setReviews((prev) => prev.map((r) => (r.id === reviewId ? rolledBack : r)));
      }
      throw new Error(error.message ? `답글 저장에 실패했습니다: ${error.message}` : "답글 저장에 실패했습니다.");
    }
    if (previous) {
      notifyDiverPush(
        previous.diverId,
        "작성하신 후기에 강사 답글이 달렸습니다",
        reply.length > 60 ? `${reply.slice(0, 60)}...` : reply,
        `/tour/${previous.tourId}`,
      );
    }
  };

  // 쿠폰 목록은 관리자만 읽을 수 있다(보안 점검 2026-12-04). 손님은 입력한 코드 하나만 서버에 물어본다.
  const getCouponByCode = async (code: string) => {
    const { data, error } = await supabase.rpc("lookup_coupon", { p_code: code });
    if (error || !data?.[0]) return undefined;
    return mapCouponRow(data[0]);
  };

  /** 관리자 — 신규 쿠폰 발급. */
  const addCoupon = async (
    input: Omit<Coupon, "id" | "createdAt" | "usedCount">,
  ): Promise<Coupon> => {
    const normalizedCode = input.code.trim().toUpperCase();
    const { data, error } = await supabase
      .from("coupons")
      .insert({
        code: normalizedCode,
        discount_type: input.discountType,
        discount_value: input.discountValue,
        min_purchase: input.minPurchase,
        max_discount: input.maxDiscount ?? null,
        expires_at: input.expiresAt ?? null,
        usage_limit: input.usageLimit ?? null,
        active: input.active,
      })
      .select()
      .single();

    if (error || !data) {
      // 예전에는 실패해도 로컬 전용 가짜 쿠폰으로 조용히 넘어가서, 관리자에게는 발급된
      // 것처럼 보이지만 실제로는 DB에 없어 사용자가 그 코드를 입력하면 "존재하지 않는
      // 쿠폰"으로 실패하는 문제가 있었다. 명확히 에러를 던져 AdminCouponsPage가 실패로
      // 처리하도록 한다.
      console.error("[addCoupon] coupons insert 실패:", error);
      throw new Error(
        error?.message ? `쿠폰 발급에 실패했습니다: ${error.message}` : "쿠폰 발급에 실패했습니다. 잠시 후 다시 시도해주세요.",
      );
    }
    const coupon: Coupon = mapCouponRow(data);
    setCoupons((prev) => [coupon, ...prev]);
    return coupon;
  };

  /** 관리자 — 쿠폰 활성/비활성 토글. */
  const toggleCouponActive = async (couponId: string) => {
    const target = coupons.find((c) => c.id === couponId);
    if (!target) return;
    const nextActive = !target.active;
    setCoupons((prev) => prev.map((c) => (c.id === couponId ? { ...c, active: nextActive } : c)));
    const { error } = await supabase.from("coupons").update({ active: nextActive }).eq("id", couponId);
    if (error) {
      console.error("[toggleCouponActive] coupons 업데이트 실패:", error);
      setCoupons((prev) => prev.map((c) => (c.id === couponId ? { ...c, active: target.active } : c)));
      throw new Error(error.message ? `쿠폰 상태 변경에 실패했습니다: ${error.message}` : "쿠폰 상태 변경에 실패했습니다.");
    }
  };

  /** 관리자 — 쿠폰 삭제. */
  const deleteCoupon = async (couponId: string) => {
    let previous: Coupon | undefined;
    setCoupons((prev) => {
      previous = prev.find((c) => c.id === couponId);
      return prev.filter((c) => c.id !== couponId);
    });
    const { error } = await supabase.from("coupons").delete().eq("id", couponId);
    if (error) {
      console.error("[deleteCoupon] coupons 삭제 실패:", error);
      if (previous) {
        const restored = previous;
        setCoupons((prev) => [...prev, restored]);
      }
      throw new Error(error.message ? `쿠폰 삭제에 실패했습니다: ${error.message}` : "쿠폰 삭제에 실패했습니다.");
    }
  };

  const deleteReview = async (reviewId: string) => {
    let previous: Review | undefined;
    setReviews((prev) => {
      previous = prev.find((r) => r.id === reviewId);
      return prev.map((r) => (r.id === reviewId ? { ...r, deleted: true } : r));
    });
    const { error } = await supabase.from("reviews").update({ deleted: true }).eq("id", reviewId);
    if (error) {
      console.error("[deleteReview] 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setReviews((prev) => prev.map((r) => (r.id === reviewId ? rolledBack : r)));
      }
      throw new Error(error.message ? `후기 삭제에 실패했습니다: ${error.message}` : "후기 삭제에 실패했습니다.");
    }
  };

  const markInstructorNotificationRead = (notificationId: string) => {
    setInstructorNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, read: true } : n)),
    );
    void supabase
      .from("instructor_notifications")
      .update({ read: true })
      .eq("id", notificationId)
      .then(({ error }) => {
        if (error) console.error("[markInstructorNotificationRead] 업데이트 실패:", error);
      });
  };

  /**
   * 예약 취소 (즉시 처리 경로). ALL BLUE 공식 환불 규정에 따라 환불율을 계산하고,
   * 예약 상태를 'cancelled'로 전환한 뒤 연결된 강사 정산(Payout)을 원자적으로 롤백한다.
   * (release된 정산은 되돌리지 않는다.)
   */
  const cancelBooking = async (bookingId: string, reason: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    const tour = booking ? tours.find((t) => t.id === booking.tourId) : undefined;
    if (!booking || !tour) return { refundRate: 0, refundAmount: 0 };

    const refundRate = computeRefundRate(tour);
    const refundAmount = computeRefundAmount(booking.totalPaid, refundRate);
    const previous = booking;

    setBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? { ...b, status: "cancelled", cancelReason: reason, refundRate, refundAmount }
          : b,
      ),
    );
    // refund_rate/refund_amount는 서버 컬럼 권한이 회수돼 있어(마이그레이션 20260813150000)
    // 직접 update로 못 바꾼다 — 실제 환불율은 이 RPC 안에서 서버가 잔여일수 기준으로 다시
    // 계산한다(클라이언트가 보낸 값을 신뢰하지 않음). 위에서 계산한 refundRate/refundAmount는
    // 낙관적 UI 갱신과 이 함수의 반환값(호출부의 즉시 안내 문구)용이다.
    const { error: cancelBookingError } = await supabase.rpc("cancel_booking_with_refund", {
      p_booking_id: bookingId,
      p_reason: reason,
      p_full_refund: false,
    });
    if (cancelBookingError) {
      console.error("[cancelBooking] 예약 취소/정산 RPC 실패:", cancelBookingError);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? previous : b)));
      throw new Error(
        cancelBookingError.message
          ? `예약 취소에 실패했습니다: ${cancelBookingError.message}`
          : "예약 취소에 실패했습니다.",
      );
    }
    kickRefunds(); // 환불 요청이 쌓였으면 서버가 토스 결제 취소를 실행한다

    // 서버(cancel_booking_settlement)와 동일한 규칙: 이미 지급 완료(released)된 정산은
    // 되돌리지 않는다. 전액환불이면 정산을 취소 처리하고, 부분환불이면 회사가 보유하는
    // 비율만큼 강사 정산 금액을 비례 축소한다(0원 처리하지 않음 — 늦은 취소에 대해 강사도
    // 보유분에서는 정상 비율로 정산받아야 하므로).
    const retainedFraction = Math.max(0, 1 - refundRate);
    setPayouts((prev) =>
      prev.map((p) => {
        if (p.bookingId !== bookingId || p.status === "released") return p;
        if (retainedFraction <= 0) return { ...p, status: "cancelled" as const };
        return {
          ...p,
          firstAmount: Math.round(p.firstAmount * retainedFraction),
          secondAmount: Math.round(p.secondAmount * retainedFraction),
          withholdingTaxAmount:
            p.withholdingTaxAmount !== undefined ? Math.round(p.withholdingTaxAmount * retainedFraction) : p.withholdingTaxAmount,
          netPayoutAmount:
            p.netPayoutAmount !== undefined ? Math.round(p.netPayoutAmount * retainedFraction) : p.netPayoutAmount,
        };
      }),
    );
    void fetchTourConfirmedCounts();

    return { refundRate, refundAmount };
  };

  /** 강사가 방을 배정/수정할 때 사용. roomNo를 null로 넘기면 배정 해제(미배정으로 되돌림). */
  const updateBookingRoom = async (bookingId: string, roomNo: string | null) => {
    let previous: Booking | undefined;
    setBookings((prev) => {
      previous = prev.find((b) => b.id === bookingId);
      return prev.map((b) => (b.id === bookingId ? { ...b, roomNo: roomNo ?? undefined } : b));
    });
    const { error } = await supabase.from("bookings").update({ room_no: roomNo }).eq("id", bookingId);
    if (error) {
      console.error("[updateBookingRoom] 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setBookings((prev) => prev.map((b) => (b.id === bookingId ? rolledBack : b)));
      }
      throw new Error(error.message ? `방 배정 저장에 실패했습니다: ${error.message}` : "방 배정 저장에 실패했습니다.");
    }
  };

  /** 예약 1건에 동반자가 여러 명 있을 때, 동반자 개인의 방 번호만 따로 배정/수정한다.
   * companions 컬럼이 jsonb라 스키마 변경 없이 배열 안의 해당 인덱스 객체만 갱신해서
   * 통째로 다시 저장하면 된다. */
  const updateCompanionRoom = async (bookingId: string, companionIndex: number, roomNo: string | null) => {
    const target = bookings.find((b) => b.id === bookingId);
    if (!target) return;
    const previousCompanions = target.companions;
    const nextCompanions = (target.companions ?? []).map((c, idx) =>
      idx === companionIndex ? { ...c, roomNo: roomNo ?? undefined } : c,
    );
    setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, companions: nextCompanions } : b)));
    const { error } = await supabase.from("bookings").update({ companions: nextCompanions }).eq("id", bookingId);
    if (error) {
      console.error("[updateCompanionRoom] 업데이트 실패:", error);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? { ...b, companions: previousCompanions } : b)));
      throw new Error(error.message ? `방 배정 저장에 실패했습니다: ${error.message}` : "방 배정 저장에 실패했습니다.");
    }
  };

  /** 천재지변/의료 사유 등 즉시 환불이 아닌 운영팀 심사가 필요한 취소 요청을 접수한다. */
  const submitCancellationForReview = async (bookingId: string, reason: string, evidenceFileNames: string[]) => {
    const cancelRequestedAt = new Date().toISOString();
    let previous: Booking | undefined;
    setBookings((prev) => {
      previous = prev.find((b) => b.id === bookingId);
      return prev.map((b) =>
        b.id === bookingId
          ? { ...b, status: "cancel_pending_review", cancelReason: reason, evidenceFileNames, cancelRequestedAt }
          : b,
      );
    });
    const { error } = await supabase
      .from("bookings")
      .update({
        status: "cancel_pending_review",
        cancel_reason: reason,
        evidence_file_names: evidenceFileNames,
        cancel_requested_at: cancelRequestedAt,
      })
      .eq("id", bookingId);
    if (error) {
      console.error("[submitCancellationForReview] 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setBookings((prev) => prev.map((b) => (b.id === bookingId ? rolledBack : b)));
      }
      throw new Error(
        error.message ? `취소 요청 접수에 실패했습니다: ${error.message}` : "취소 요청 접수에 실패했습니다.",
      );
    }
  };

  /**
   * 관리자 취소 심사 처리: 승인 시 전액 환불 + 정산 롤백 + 강사 페널티 알림 발행,
   * 반려 시 예약을 원상 복구한다.
   */
  const resolveCancellationReview = async (bookingId: string, approved: boolean, rejectReason?: string) => {
    const booking = bookings.find((b) => b.id === bookingId);
    const tour = booking ? tours.find((t) => t.id === booking.tourId) : undefined;

    if (approved) {
      setBookings((prev) =>
        prev.map((b) =>
          b.id === bookingId
            ? { ...b, status: "cancelled", refundRate: 1, refundAmount: b.totalPaid }
            : b,
        ),
      );
      // refund_rate/refund_amount는 서버 컬럼 권한이 회수돼 있어(마이그레이션 20260813150000)
      // 이 RPC로만 승인 처리할 수 있다 — 신청 당시 제출된 사유(cancelReason)를 그대로 유지한다.
      const { error: approveBookingError } = await supabase.rpc("cancel_booking_with_refund", {
        p_booking_id: bookingId,
        p_reason: booking?.cancelReason ?? "관리자 승인",
        p_full_refund: true,
      });
      if (approveBookingError) {
        console.error("[resolveCancellationReview] bookings 취소/정산 RPC 실패(승인):", approveBookingError);
        if (booking) {
          const rolledBack = booking;
          setBookings((prev) => prev.map((b) => (b.id === bookingId ? rolledBack : b)));
        }
        throw new Error(
          approveBookingError.message
            ? `강제 환불 승인에 실패했습니다: ${approveBookingError.message}`
            : "강제 환불 승인에 실패했습니다.",
        );
      }
      kickRefunds();

      setPayouts((prev) =>
        prev.map((p) =>
          p.bookingId === bookingId && p.status !== "released" ? { ...p, status: "cancelled" } : p,
        ),
      );
      void fetchTourConfirmedCounts();

      // 관리자가 [강제 환불 승인]을 실행하는 즉시 담당 강사에게 고위험 페널티 알림을 발행한다.
      if (booking && tour) {
        void persistInstructorNotification({
          instructorId: tour.instructorId,
          tourId: tour.id,
          bookingId: booking.id,
          tourTitle: tour.title,
          diverName: maskName(booking.diverName),
          selectedOptionNames: booking.selectedOptions.map((o) => o.name),
          settlementAmount: booking.basePrice + booking.optionsCost,
          createdAt: new Date().toISOString(),
          type: "forced_refund_penalty",
        });
        notifyInstructorPush(
          tour.instructorId,
          "강제 환불 승인 조치",
          `${tour.title} 투어 예약 건에 대해 관리자가 강제 환불을 승인했습니다.`,
          "/instructor/arbitration",
        );
      }
    } else {
      setBookings((prev) =>
        prev.map((b) => (b.id === bookingId ? { ...b, status: "confirmed" } : b)),
      );
      const { error: rejectBookingError } = await supabase
        .from("bookings")
        .update({ status: "confirmed" })
        .eq("id", bookingId);
      if (rejectBookingError) {
        console.error("[resolveCancellationReview] bookings 업데이트 실패(반려):", rejectBookingError);
        if (booking) {
          const rolledBack = booking;
          setBookings((prev) => prev.map((b) => (b.id === bookingId ? rolledBack : b)));
        }
        throw new Error(
          rejectBookingError.message ? `기각 처리에 실패했습니다: ${rejectBookingError.message}` : "기각 처리에 실패했습니다.",
        );
      }

      // 반려 사유를 다이버에게 즉시 전달한다 (컬럼 미존재로 영구 저장은 아직 불가, 우선 실시간 알림으로 전달).
      if (booking) {
        notifyDiverPush(
          booking.diverId,
          "취소 신청이 반려되었습니다",
          rejectReason
            ? `사유: ${rejectReason}`
            : "예약이 다시 확정 처리되었습니다. 자세한 사유는 고객센터로 문의해주세요.",
          "/mypage",
        );
      }
    }
  };

  /**
   * 관리자 — 강사가 제출한 투어 취소 증빙(tour_cancellation_claims)을 검토해 승인/반려한다.
   * 승인 시: 취소 당시 cancelled 처리됐던 정산 중 이 건과 연관된 것만 1차 정산(80%)을 되살려
   * "정산 예정" 상태로 되돌린다. 투어가 실제 진행되지 않았으므로 2차 정산(20%)은 0원 처리한다.
   * 반려 시: 정산은 취소된 상태 그대로 유지되고, 사유만 안내 메모로 강사에게 전달된다.
   */
  const reviewTourCancellationClaim = async (
    claimId: string,
    approved: boolean,
    adminNote: string,
    reviewedBy: string,
  ): Promise<void> => {
    const claim = tourCancellationClaims.find((c) => c.id === claimId);
    if (!claim) throw new Error("취소 신청 정보를 찾을 수 없습니다.");

    const reviewedAt = new Date().toISOString();
    const nextStatus: TourCancellationClaimStatus = approved ? "approved" : "rejected";

    setTourCancellationClaims((prev) =>
      prev.map((c) => (c.id === claimId ? { ...c, status: nextStatus, adminNote, reviewedBy, reviewedAt } : c)),
    );
    const { error } = await supabase
      .from("tour_cancellation_claims")
      .update({
        status: nextStatus,
        admin_note: adminNote || null,
        reviewed_by: reviewedBy,
        reviewed_at: reviewedAt,
      })
      .eq("id", claimId);
    if (error) {
      console.error("[reviewTourCancellationClaim] tour_cancellation_claims 업데이트 실패:", error);
      throw new Error(
        error.message ? `검토 처리에 실패했습니다: ${error.message}` : "검토 처리에 실패했습니다.",
      );
    }

    if (approved && claim.affectedBookingIds.length > 0) {
      setPayouts((prev) =>
        prev.map((p) =>
          claim.affectedBookingIds.includes(p.bookingId) ? { ...p, status: "scheduled", secondAmount: 0 } : p,
        ),
      );
      const { error: payoutError } = await supabase.rpc("admin_restore_settlement_after_claim", {
        p_booking_ids: claim.affectedBookingIds,
      });
      if (payoutError) {
        console.error("[reviewTourCancellationClaim] payouts 되살리기 실패:", payoutError);
      }
    }

    void addInstructorAdminNote({
      instructorId: claim.instructorId,
      senderRole: "admin",
      senderName: "관리자",
      body: approved
        ? `제출하신 투어 취소 증빙이 승인되어 1차 정산(80%)이 정산 예정 상태로 복구되었습니다.${adminNote ? ` (${adminNote})` : ""}`
        : `제출하신 투어 취소 증빙이 반려되었습니다.${adminNote ? ` 사유: ${adminNote}` : ""}`,
    });
  };

  /** 강사-최고관리자 비밀 중재방에 메시지(및 첨부파일)를 추가한다. */
  /**
   * 강사↔최고관리자 비밀 중재방 메시지를 등록한다.
   * chat_messages(addChatMessage)와 동일하게, realtime 구독이 로컬 state를 갱신하므로
   * 여기서는 insert만 수행한다(낙관적 업데이트 없음 — 중복 추가 방지).
   * 예전에는 이 함수가 로컬 메모리에만 메시지를 쌓아 DB에 전혀 저장되지 않았다(새로고침/
   * 다른 세션에서 대화가 사라짐, 강사·관리자가 실제로 대화 불가). 반드시 서버에 저장하고,
   * 실패하면 호출부(ArbitrationChatRoom)가 사용자에게 알릴 수 있도록 에러를 던진다.
   */
  const addArbitrationMessage = async (input: Omit<ArbitrationMessage, "id" | "createdAt">): Promise<void> => {
    const { error } = await supabase.from("arbitration_messages").insert({
      room_id: input.roomId,
      instructor_id: input.instructorId,
      sender_role: input.senderRole,
      sender_name: input.senderName,
      body: input.body,
      attachment_names: input.attachmentNames ?? [],
      attachment_urls: input.attachmentUrls ?? [],
    });
    if (error) {
      console.error("[addArbitrationMessage] arbitration_messages insert 실패:", error);
      throw new Error(
        error.message ? `메시지 전송에 실패했습니다: ${error.message}` : "메시지 전송에 실패했습니다.",
      );
    }

    // 비밀 중재방은 강제환불/페널티 등 실제 돈이 걸린 분쟁을 다루는데, 지금까지 상대방에게
    // 아무 알림도 안 가서 인앱을 직접 열어보지 않으면 새 메시지를 놓칠 수 있었다.
    // 관리자가 보내면 강사에게 푸시/이메일/알림센터로, 강사가 보내면 관리자 전원에게
    // 이메일로 알린다(admin 쪽엔 별도 알림벨 UI가 없어 이메일이 유일한 채널).
    if (input.senderRole === "admin") {
      const createdAt = new Date().toISOString();
      void persistInstructorNotification({
        instructorId: input.instructorId,
        tourId: "",
        tourTitle: "비밀 중재방",
        message: input.body,
        createdAt,
        type: "arbitration_message",
      });
      notifyInstructorPush(
        input.instructorId,
        "비밀 중재방에 새 메시지가 도착했습니다",
        input.body,
        "/instructor/arbitration",
      );
    } else {
      void (async () => {
        const { data: admins } = await supabase.from("profiles").select("id").eq("role", "admin");
        for (const admin of admins ?? []) {
          void sendEmailToProfile(admin.id, {
            subject: `[중재방] ${input.senderName} 강사 메시지 도착`,
            body: `비밀 중재방에 강사(${input.senderName})가 메시지를 남겼습니다.\n\n${input.body}\n\n관리자 페이지 > 중재방에서 확인해주세요.`,
          });
        }
      })();
    }
  };

  /**
   * 관리자 ↔ 강사 전용 비공개 안내 메모(instructor_admin_notes) 전송.
   * arbitration_messages와 동일하게 insert만 수행하고, 화면 반영은 realtime 구독이 담당한다.
   */
  const addInstructorAdminNote = async (input: Omit<InstructorAdminNote, "id" | "createdAt">): Promise<void> => {
    const { data, error } = await supabase
      .from("instructor_admin_notes")
      .insert({
        instructor_id: input.instructorId,
        sender_role: input.senderRole,
        sender_name: input.senderName,
        body: input.body,
      })
      .select()
      .single();
    if (error) {
      console.error("[addInstructorAdminNote] instructor_admin_notes insert 실패:", error);
      throw new Error(
        error.message ? `메시지 전송에 실패했습니다: ${error.message}` : "메시지 전송에 실패했습니다.",
      );
    }
    // realtime 구독(수신 이벤트)만으로는 발신자 본인 화면에 반영되기까지 왕복 지연이 있고,
    // supabase_realtime publication 설정 누락 같은 서버 설정 문제가 생기면 아예 반영이 안 될 수도
    // 있다(실제로 이 테이블이 publication에서 빠져있어 "안내 남기기"가 작동 안 하는 것처럼 보이던
    // 버그가 있었다) — 그런 상황에서도 최소한 보낸 사람 화면에는 즉시 보이도록 낙관적으로 반영한다.
    if (data) {
      const sent = mapInstructorAdminNoteRow(data);
      setInstructorAdminNotes((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
    }
  };

  /** 신규 이용센터를 Enter Cloud(Supabase) `centers` 테이블에 등록한다. */
  const addCenter = async (input: NewCenterInput): Promise<Center> => {
    const { data, error } = await supabase
      .from("centers")
      .insert({
        name: input.name,
        country: input.country,
        address: input.address,
        google_map: input.googleMap,
        homepage: input.homepage,
        instagram: input.instagram,
        phone: input.phone,
        features: input.features,
        status: input.status ?? "pending",
      })
      .select()
      .single();

    if (error || !data) {
      // addSupportTicket과 동일한 이유로, 실패 시 로컬 전용 가짜 센터로 조용히 넘어가지 않고
      // 명확히 에러를 던진다 — 그래야 관리자 화면이 실패를 알고 사용자에게 알릴 수 있다.
      console.error("[addCenter] centers insert 실패:", error);
      throw new Error(
        error?.message ? `센터 등록에 실패했습니다: ${error.message}` : "센터 등록에 실패했습니다. 잠시 후 다시 시도해주세요.",
      );
    }
    const center = mapCenterRow(data);
    setCenters((prev) => [...prev, center]);
    return center;
  };

  /** 관리자 — 이용센터 정보를 수정한다. */
  const updateCenter = async (centerId: string, updates: NewCenterInput): Promise<void> => {
    let previous: Center | undefined;
    setCenters((prev) => {
      previous = prev.find((c) => c.id === centerId);
      return prev.map((c) => (c.id === centerId ? { ...c, ...updates } : c));
    });
    const { error } = await supabase
      .from("centers")
      .update({
        name: updates.name,
        country: updates.country,
        address: updates.address,
        google_map: updates.googleMap,
        homepage: updates.homepage,
        instagram: updates.instagram,
        phone: updates.phone,
        features: updates.features,
      })
      .eq("id", centerId);
    if (error) {
      console.error("[updateCenter] centers 업데이트 실패:", error);
      if (previous) {
        const rolledBack = previous;
        setCenters((prev) => prev.map((c) => (c.id === centerId ? rolledBack : c)));
      }
      throw new Error(
        error.message ? `센터 정보 저장에 실패했습니다: ${error.message}` : "센터 정보 저장에 실패했습니다.",
      );
    }
  };

  /**
   * 관리자 — 이용센터를 삭제한다. tours.center_id가 이 센터를 참조 중이면 FK 제약(NO ACTION)에
   * 걸려 실제 DELETE는 실패하는데, 예전엔 이 에러를 잡지 않고 낙관적으로 먼저 목록에서
   * 지워버려서 "삭제했습니다" 토스트까지 뜨고 화면에서도 사라졌다가, 새로고침하면 실제로는
   * 안 지워진 센터가 다시 나타나는 문제가 있었다. 실패 시 되돌리고 에러를 던져 호출부가
   * 실패를 알 수 있게 한다.
   */
  const deleteCenter = async (centerId: string): Promise<void> => {
    let previous: Center | undefined;
    setCenters((prev) => {
      previous = prev.find((c) => c.id === centerId);
      return prev.filter((c) => c.id !== centerId);
    });
    const { error } = await supabase.from("centers").delete().eq("id", centerId);
    if (error) {
      console.error("[deleteCenter] centers 삭제 실패:", error);
      if (previous) {
        const restored = previous;
        setCenters((prev) => [...prev, restored]);
      }
      throw new Error(
        error.code === "23503"
          ? "이 센터를 사용 중인 투어가 있어 삭제할 수 없습니다. 먼저 해당 투어를 정리해주세요."
          : error.message
            ? `센터 삭제에 실패했습니다: ${error.message}`
            : "센터 삭제에 실패했습니다.",
      );
    }
  };

  /**
   * 관리자 — 센터 승인/반려 처리. 예전에는 이 상태 자체가 스키마에 없어서 강사가 투어 생성
   * 중 등록한 센터가 검증 없이 바로 전체 노출됐고, 대시보드/관리자 화면엔 "승인됨" 배지가
   * 하드코딩되어 있었다(#216/#217/#249/#269 회귀 방지).
   */
  const setCenterStatus = async (
    centerId: string,
    status: "approved" | "rejected",
    reason?: string,
  ): Promise<void> => {
    const rejectionReason = status === "rejected" ? reason : undefined;
    const { error } = await supabase
      .from("centers")
      .update({ status, rejection_reason: rejectionReason ?? null })
      .eq("id", centerId);
    if (error) {
      console.error("[setCenterStatus] centers 업데이트 실패:", error);
      throw new Error("센터 상태 변경에 실패했습니다: " + error.message);
    }
    setCenters((prev) =>
      prev.map((c) => (c.id === centerId ? { ...c, status, rejectionReason } : c)),
    );
  };

  /** 1:1 문의 / 분쟁조정 / 신고를 통합 접수한다. */
  const addSupportTicket = async (input: NewSupportTicketInput): Promise<SupportTicket> => {
    const { data, error } = await supabase
      .from("support_tickets")
      .insert({
        user_id: input.userId,
        booking_id: input.bookingId,
        type: input.type,
        category: input.category,
        title: input.title,
        content: input.content,
        attachment_names: input.attachmentNames ?? [],
      })
      .select()
      .single();

    if (error || !data) {
      // 접수 INSERT가 실패했는데도 로컬에만 존재하는 가짜 티켓 객체로 조용히 넘어가면,
      // 사용자는 "접수되었습니다" 성공 토스트를 보지만 실제로는 DB에 아무것도 남지 않는다
      // (신고/1:1문의/분쟁조정 모두 이 함수를 공유하므로 세 가지 다 해당). 반드시 에러를
      // 던져서 SupportTicketForm이 실패로 처리하고 사용자에게 알리도록 한다.
      console.error("[addSupportTicket] support_tickets insert 실패:", error);
      throw new Error(
        error?.message ? `접수에 실패했습니다: ${error.message}` : "접수에 실패했습니다. 잠시 후 다시 시도해주세요.",
      );
    }
    const ticket = mapSupportTicketRow(data);
    setSupportTickets((prev) => [ticket, ...prev]);
    return ticket;
  };

  /** 관리자가 고객센터 접수 건의 처리 상태/답변을 갱신한다. */
  const updateSupportTicketStatus = async (
    ticketId: string,
    status: SupportTicketStatus,
    adminReply?: string,
  ): Promise<void> => {
    const { error } = await supabase
      .from("support_tickets")
      .update({ status, admin_reply: adminReply, updated_at: new Date().toISOString() })
      .eq("id", ticketId);
    if (error) {
      console.error("[updateSupportTicketStatus] support_tickets 업데이트 실패:", error);
      throw new Error(
        error.message ? `문의 답변 저장에 실패했습니다: ${error.message}` : "문의 답변 저장에 실패했습니다.",
      );
    }
    setSupportTickets((prev) =>
      prev.map((t) => (t.id === ticketId ? { ...t, status, adminReply: adminReply ?? t.adminReply } : t)),
    );

    // 관리자 답변이 새로 등록된 경우, 문의를 남긴 사용자에게 답변 완료를 즉시 알려준다.
    if (adminReply && adminReply.trim()) {
      const ticket = supportTickets.find((t) => t.id === ticketId);
      if (ticket) {
        notifyDiverPush(
          ticket.userId,
          "문의하신 내용에 답변이 등록되었습니다",
          adminReply.length > 60 ? `${adminReply.slice(0, 60)}...` : adminReply,
          "/mypage",
        );
      }
    }
  };

  /** 기업/단체 문의 게시판 접수 — 로그인한 다이버/강사(관리자 포함)만 접수 가능(RLS로 강제).
   *  조회는 관리자만 가능해서 insert 뒤 select로 되읽으면 항상 실패하므로
   *  (addSupportTicket과 달리) select를 체이닝하지 않고 성공 여부만 확인한다. */
  const addBusinessInquiry = async (input: NewBusinessInquiryInput): Promise<void> => {
    const { error } = await supabase.from("business_inquiries").insert({
      company_name: input.companyName,
      contact_name: input.contactName,
      phone: input.phone,
      email: input.email,
      message: input.message,
    });
    if (error) {
      console.error("[addBusinessInquiry] business_inquiries insert 실패:", error);
      throw new Error(
        error.message ? `문의 접수에 실패했습니다: ${error.message}` : "문의 접수에 실패했습니다. 잠시 후 다시 시도해주세요.",
      );
    }
  };

  /** 관리자가 기업/단체 문의의 처리 상태/답변을 갱신한다. */
  const updateBusinessInquiryStatus = async (
    inquiryId: string,
    status: BusinessInquiryStatus,
    adminReply?: string,
  ): Promise<void> => {
    const { error } = await supabase
      .from("business_inquiries")
      .update({ status, admin_reply: adminReply, updated_at: new Date().toISOString() })
      .eq("id", inquiryId);
    if (error) {
      console.error("[updateBusinessInquiryStatus] business_inquiries update 실패:", error);
      throw new Error(`답변 저장에 실패했습니다: ${error.message}`);
    }
    setBusinessInquiries((prev) =>
      prev.map((b) => (b.id === inquiryId ? { ...b, status, adminReply: adminReply ?? b.adminReply } : b)),
    );
  };

  const getInstructorById = (id: string) => instructors.find((i) => i.id === id);
  // 승인 전 신청자의 프로필은 아직 다이버 목록에 있다 — 승인 큐가 계좌·서류를 볼 수 있도록 함께 찾는다.
  const getInstructorProfileById = (id: string) =>
    instructorProfiles.find((p) => p.id === id) ?? diverProfiles.find((p) => p.id === id);
  const getTourById = (id: string) => tours.find((t) => t.id === id);
  const getDiveCenterByInstructorId = (id: string) =>
    MOCK_DIVE_CENTERS.find((c) => c.instructorId === id);
  const getCenterById = (id: string) => centers.find((c) => c.id === id);

  const addNotice = (input: Omit<Notice, "id" | "createdAt">): Notice => {
    const notice: Notice = { id: nextId("notice"), createdAt: new Date().toISOString(), ...input };
    setNotices((prev) => [notice, ...prev]);
    return notice;
  };

  const deleteNotice = (noticeId: string) => {
    setNotices((prev) => prev.filter((n) => n.id !== noticeId));
  };

  // 시연용 샘플 투어("(샘플" 제목)는 공개 목록에서 뺀다 — 토스 심사(12-14)에서 샘플을 눌러 "모집 마감"만 보고 연동 확인을 못 했다.
  // 관리자와 앱 심사 계정에는 그대로 보인다. getTourById 는 전체 목록을 써서 샘플 주소로 직접 들어오면 상세는 열린다.
  const showSamples = role === "admin" || user?.email?.toLowerCase() === APP_REVIEW_EMAIL;
  const listedTours = useMemo(() => (showSamples ? tours : tours.filter((t) => !isSampleContent(t.title))), [tours, showSamples]);

  const value = useMemo<AppDataContextValue>(
    () => ({
      tours: listedTours,
      toursLoading,
      instructors,
      instructorsLoading,
      instructorProfiles,
      diverProfiles,
      publicProfiles,
      getConfirmedParticipantCount,
      fetchMaskedTourParticipants,
      adminProfile: MOCK_ADMIN_PROFILE,
      bookings,
      bookingsLoading,
      payouts,
      penalties,
      reports,
      chatMessages,
      tourSettlements,
      settlementConfirmations,
      bookmarkedTourIds,
      bookmarkedInstructorIds,
      reviews,
      inquiries,
      instructorNotifications,
      arbitrationMessages,
      instructorAdminNotes,
      tourCancellationClaims,
      centers,
      centersLoading,
      supportTickets,
      supportTicketsLoading,
      businessInquiries,
      businessInquiriesLoading,
      notices,
      coupons,
      addTour,
      resolveUnderMinDecision,
      forceCancelTourBookings,
      cancelTourByInstructor,
      reviewTourCancellationClaim,
      updateTourNotice,
      updateTourItinerary,
      updateTourMeetingInfo,
      updateTour,
      setTourAdminStatus,
      closeTourRecruiting,
      deleteTour,
      updateBookingTravelInfo,
      updateDiverProfile,
      addBooking,
      registerPaidBooking,
      submitInstructorApplication,
      addDiverSignup,
      registerDiverProfile,
      setProfileStatus,
      setPayoutStatus,
      addReport,
      resolveReport,
      addChatMessage,
      getTourSettlement,
      getSettlementConfirmations,
      saveTourSettlement,
      finalizeTourSettlement,
      reopenTourSettlement,
      confirmSettlement,
      unconfirmSettlement,
      setInstructorVerified,
      rejectInstructorApplication,
      setInstructorPenalty,
      voidPenalty,
      updateInstructorProfile,
      submitInstructorDocumentCorrection,
      clearInstructorDocumentReview,
      setInstructorBankVerified,
      toggleBookmark,
      isBookmarked,
      toggleInstructorBookmark,
      isInstructorBookmarked,
      addInquiry,
      addReview,
      getReviewByBookingId,
      getReviewsByTourId,
      getReviewsByInstructorId,
      reportReview,
      replyToReview,
      deleteReview,
      getCouponByCode,
      addCoupon,
      toggleCouponActive,
      deleteCoupon,
      markInstructorNotificationRead,
      cancelBooking,
      updateBookingRoom,
      updateCompanionRoom,
      submitCancellationForReview,
      resolveCancellationReview,
      retryBookingSettlement,
      addArbitrationMessage,
      addInstructorAdminNote,
      addCenter,
      updateCenter,
      setCenterStatus,
      deleteCenter,
      addSupportTicket,
      updateSupportTicketStatus,
      addBusinessInquiry,
      updateBusinessInquiryStatus,
      addNotice,
      deleteNotice,
      getInstructorById,
      getInstructorProfileById,
      getTourById,
      getDiveCenterByInstructorId,
      getCenterById,
    }),
    [
      listedTours,
      toursLoading,
      instructors,
      instructorsLoading,
      instructorProfiles,
      diverProfiles,
      publicProfiles,
      tourConfirmedCounts,
      bookings,
      bookingsLoading,
      payouts,
      penalties,
      reports,
      chatMessages,
      tourSettlements,
      settlementConfirmations,
      bookmarkedTourIds,
      bookmarkedInstructorIds,
      reviews,
      inquiries,
      instructorNotifications,
      arbitrationMessages,
      instructorAdminNotes,
      tourCancellationClaims,
      centers,
      centersLoading,
      supportTickets,
      supportTicketsLoading,
      businessInquiries,
      businessInquiriesLoading,
      notices,
      coupons,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error("useAppData must be used within AppDataProvider");
  return ctx;
}
