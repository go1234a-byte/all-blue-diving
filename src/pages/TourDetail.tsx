import { BusinessFooter } from "@/components/layout/BusinessFooter";
import { usePageMeta, toDescription } from "@/hooks/usePageMeta";
import { useEffect, useState } from "react";
import { TourSummaryStrip } from "@/components/tour/TourSummaryStrip";
import { TourNotice } from "@/components/tour/TourNotice";
import { ReviewPhotoStrip } from "@/components/tour/ReviewPhotoStrip";
import { ItineraryTimeline } from "@/components/tour/ItineraryTimeline";
import { PartySizeStepper } from "@/components/tour/PartySizeStepper";
import { TourDetailTabs, type DetailTab } from "@/components/tour/TourDetailTabs";
import { conditionFacts, seatState, seatsLeft } from "@/lib/tourDisplay";
import { CANCELLATION_POLICY_LINES, CANCELLATION_POLICY_NOTE } from "@/lib/refund";
import { useNavigate, useParams, Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Backpack, Bookmark, CalendarDays, Compass, ImageDown, MapPin, MessageCircle, Share2, ShieldCheck, Star, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TourGallery } from "@/components/tour/TourGallery";
import { InstructorTrustCard } from "@/components/tour/InstructorTrustCard";
import { TourFlightsBlock } from "@/components/tour/TourFlightsBlock";
import { WaitlistButton } from "@/components/waitlist/WaitlistButton";
import { SeasonHint } from "@/components/season/SeasonHint";
import { DiveCenterCard } from "@/components/tour/DiveCenterCard";
import { TourCenterCard } from "@/components/tour/TourCenterCard";
import { InclusionsExclusionsCard } from "@/components/tour/InclusionsExclusionsCard";
import { CostAtAGlanceCard } from "@/components/tour/CostAtAGlanceCard";
import { EligibilityCheckCard } from "@/components/tour/EligibilityCheckCard";
import { TourOptionsSelector } from "@/components/tour/TourOptionsSelector";
import { ReviewList } from "@/components/tour/ReviewList";
import { TripShareDialog } from "@/components/tour/TripShareDialog";
import { PolicyDisclosure } from "@/components/policy/PolicyDisclosure";
import { useAppData } from "@/contexts/AppDataContext";
import { useRole } from "@/contexts/RoleContext";
import { useToast } from "@/hooks/use-toast";
import { applyPlatformFee, formatKRW, estimateTotal } from "@/lib/pricing";
import { calculateAge, formatDateKR, formatDateRangeKR } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { stripLeadingLabel, tourLevelLabel, isDepartureConfirmed } from "@/lib/tourLabels";
import { ACTIVITY_LABEL, ACTIVITY_BADGE_CLASS } from "@/lib/activityBadge";
import { shareOrCopyLink } from "@/lib/share";
import { useSampleLock } from "@/hooks/useSampleLock";
import { track } from "@/lib/track";

const TourDetail = () => {
  const { tourId } = useParams();
  const navigate = useNavigate();
  const {
    getTourById,
    getInstructorById,
    getDiveCenterByInstructorId,
    getCenterById,
    isBookmarked,
    toggleBookmark,
    bookings,
    diverProfiles,
    toursLoading,
    instructorsLoading,
    getConfirmedParticipantCount,
    getReviewsByTourId,
  } = useAppData();
  const { isLoggedIn, currentDiverId, currentInstructorId, authLoading } = useRole();
  const isLockedSample = useSampleLock();
  const { toast } = useToast();
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>([]);
  const [tripShareOpen, setTripShareOpen] = useState(false);
  const [partySize, setPartySize] = useState(1);

  const tour = tourId ? getTourById(tourId) : undefined;
  const tourIdForTracking = tour?.id;
  useEffect(() => {
    if (tourIdForTracking) track("view_tour", { content_ids: [tourIdForTracking], content_type: "product" });
  }, [tourIdForTracking]);
  const instructor = tour ? getInstructorById(tour.instructorId) : undefined;
  const diveCenter = tour ? getDiveCenterByInstructorId(tour.instructorId) : undefined;
  const center = tour?.centerId ? getCenterById(tour.centerId) : undefined;

  usePageMeta(
    tour
      ? {
          title: tour.title,
          description:
            toDescription(tour.description) ??
            `${tour.country} · ${tour.site}에서 떠나는 다이빙 투어를 ALL BLUE에서 확인해보세요.`,
          path: `/tour/${tour.id}`,
          image: tour.mainImageUrl,
        }
      : null,
  );

  if ((toursLoading || instructorsLoading) && (!tour || !instructor)) {
    return (
      <div className="flex min-h-full items-center justify-center p-6 text-sm text-muted-foreground">
        불러오는 중...
      </div>
    );
  }

  if (!tour || !instructor) {
    return (
      <div className="flex min-h-full items-center justify-center p-6 text-sm text-muted-foreground">
        투어 정보를 찾을 수 없습니다.
      </div>
    );
  }

  // 로그인 직후 session -> profiles 조회가 끝나기 전까지는 currentDiverId/currentInstructorId가
  // 아직 확정되지 않아, authLoading을 안 보면 이미 예약했는데도 "예약하기" 버튼이 잠깐 잘못
  // 보이거나 담당 강사 본인인데도 강사 전용 버튼이 잠깐 안 보인다. 다른 페이지와 동일하게
  // 인증 확인 중에는 로딩 상태만 보여준다.
  if (authLoading) {
    return (
      <div className="flex min-h-full items-center justify-center p-6 text-sm text-muted-foreground">
        인증 정보를 확인하는 중...
      </div>
    );
  }

  const bookmarked = isBookmarked(tour.id);
  const myBooking = currentDiverId
    ? bookings.find((b) => b.tourId === tour.id && b.diverId === currentDiverId && b.status !== "cancelled")
    : undefined;
  // bookings 배열은 RLS 때문에 이 투어의 담당 강사/관리자가 아니면 다른 사람 예약이 안 보이므로,
  // 상단에 표시되는 "X/N명 모집" 정원은 반드시 공개 집계 뷰 기반 헬퍼로 계산해야 한다. (아래
  // 참가자 목록 자체는 담당 강사일 때만 노출되는 영역이라 bookings를 그대로 써도 된다.)
  const confirmedCount = getConfirmedParticipantCount(tour.id);
  const tourReviews = getReviewsByTourId(tour.id);
  const averageRating = tourReviews.length > 0
    ? tourReviews.reduce((sum, r) => sum + r.rating, 0) / tourReviews.length
    : 0;
  // 실제 데이터 기반 하이라이트: 강사가 등록한 특징 태그 + 소규모/전담 강사 케어 등
  // 항상 참인 사실만 노출한다 (시안 문구를 그대로 베끼지 않고 실제 값으로 채움).
  const highlightItems: { icon: typeof Compass; label: string; sub: string }[] = [
    ...(tour.tags ?? []).slice(0, 2).map((tag) => ({ icon: Compass, label: tag, sub: "투어 특징" })),
    { icon: ShieldCheck, label: `최대 ${tour.maxParticipants}명 소규모`, sub: "안전 최우선 운영" },
  ].slice(0, 4);
  const selectedOptionsTotal = tour.customOptions
    .filter((o) => o.isActive && selectedOptionIds.includes(o.id))
    .reduce((sum, o) => sum + o.price, 0);
  // 결제 화면(computeInvoice)과 동일하게 [투어 금액 소계]에 플랫폼 이용 수수료 10%를 더해서 보여준다.
  // 이렇게 해야 투어 카드/상세에서 본 가격과 실제 체크아웃 결제 금액이 정확히 일치한다.
  const displayTotal = applyPlatformFee(tour.basePrice + selectedOptionsTotal);
  // 상세 하단의 예상 총액 — 인원수까지 곱한 결제 화면과 같은 계산. 인원은 잔여 정원을 넘지 않는다(최소 1).
  const activeOptionPrices = tour.customOptions
    .filter((o) => o.isActive && selectedOptionIds.includes(o.id))
    .map((o) => o.price);
  const maxParty = Math.max(1, tour.maxParticipants - confirmedCount);
  const party = Math.min(partySize, maxParty);
  const estimatedTotal = estimateTotal(tour.basePrice, activeOptionPrices, party);
  // 정원이 다 찼는데도 status가 아직 "open"으로 남아있는 경우(자동 마감 처리 이전)를 대비해,
  // 확정 인원이 최대 인원에 도달하면 그 자체로도 예약을 막는다 — 그렇지 않으면 화면상 "N/M명 모집"이
  // 꽉 찬 걸 보면서도 예약하기 버튼은 계속 눌려서 초과 예약(오버부킹)이 가능했다.
  const isFull = confirmedCount >= tour.maxParticipants;
  // 관리자가 정지/보류 처리했거나, 모집이 마감된 투어(최소 인원 미달로 취소된 경우 포함)는
  // 더 이상 예약을 받을 수 없다. tour.status는 instructor 콘솔뿐 아니라 실제 예약 가능 여부에도 반영해야 한다.
  // 시연용 샘플 투어는 실제 예약·결제를 받지 않는다(DB 트리거도 같은 기준으로 막는다).
  const isSample = isLockedSample(tour.title);
  const isOwnTour = Boolean(currentInstructorId) && tour.instructorId === currentInstructorId;
  const isBookingBlocked = isSample || isOwnTour || Boolean(tour.adminStatus) || tour.status === "closed" || isFull;
  const alreadyBooked = Boolean(myBooking);
  // 정원만 찼고 다른 막힘 사유가 없으면 "예약 불가" 대신 취소 자리 알림을 받는다.
  const canWait = isFull && !isSample && !isOwnTour && !tour.adminStatus && tour.status !== "closed" && !alreadyBooked;
  const departureConfirmed = isDepartureConfirmed(tour, confirmedCount);
  const seats = seatState(tour, confirmedCount);
  // 상세 고정 탭 — 실제로 화면에 그려지는 섹션만 넣는다.
  // 탭 순서는 화면에 그려지는 순서와 같게 둔다(집결지·일정 카드 → 강사 → 소개 → 일정 → 포함 → 후기 → 환불).
  const detailTabs: DetailTab[] = [
    ...(tour.meetingPoint || tour.meetingTime ? [{ id: "tab-meet", label: "집결지" }] : []),
    ...(instructor ? [{ id: "tab-instructor", label: "강사" }] : []),
    ...(tour.description ? [{ id: "tab-intro", label: "소개" }] : []),
    ...(tour.itineraryDays && tour.itineraryDays.length > 0 ? [{ id: "tab-itinerary", label: "일정" }] : []),
    ...(tour.inclusions.length > 0 || tour.exclusions.length > 0 ? [{ id: "tab-incl", label: "포함·불포함" }] : []),
    ...(tourReviews.length > 0 ? [{ id: "tab-reviews", label: "후기" }] : []),
    { id: "tab-notice", label: "예약 안내" },
    { id: "tab-refund", label: "환불·정책" },
  ];

  const handleBookNow = () => {
    if (isBookingBlocked) {
      toast({
        title: isOwnTour
          ? "내가 운영하는 투어예요"
          : isSample
          ? "예시 투어예요"
          : tour.adminStatus === "suspended"
          ? "정지된 투어예요"
          : tour.adminStatus === "held"
          ? "보류중인 투어예요"
          : tour.cancelledAt
          ? "취소된 투어예요"
          : "마감된 투어예요",
        description: "현재 예약을 받을 수 없는 투어입니다.",
        variant: "destructive",
      });
      return;
    }
    if (alreadyBooked) {
      toast({ title: "이미 예약한 투어예요", description: "같은 투어는 중복으로 예약할 수 없습니다." });
      return;
    }
    if (!isLoggedIn) {
      // 비회원은 투어를 자유롭게 둘러볼 수 있고, "예약하기"를 누르는 시점에만 회원가입/로그인을 안내한다.
      // 가입 완료 후에는 원래 보던 투어의 결제 화면으로 자동으로 돌아온다.
      navigate("/auth", {
        state: {
          returnTo: `/checkout/${tour.id}`,
          returnState: { selectedOptionIds, participantCount: party },
          reason: "booking",
        },
      });
      return;
    }
    navigate(`/checkout/${tour.id}`, { state: { selectedOptionIds, participantCount: party } });
  };

  const handleShare = async () => {
    const result = await shareOrCopyLink({
      title: tour.title,
      text: `${tour.country} · ${tour.site} — ALL BLUE`,
      url: window.location.href,
    });
    if (result === "copied") {
      toast({ title: "링크가 복사되었습니다", description: "카카오톡, 인스타그램 등에 붙여넣기 해보세요." });
    } else if (result === "failed") {
      toast({ title: "공유에 실패했습니다", variant: "destructive" });
    }
  };

  return (
    <div className="min-h-full bg-gradient-surface pb-44 md:pb-12">
      <header
        className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-3 px-4 md:max-w-6xl md:px-6">
          <Link to="/" className="text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="line-clamp-1 flex-1 text-base font-semibold text-foreground">{tour.title}</h1>
          <button type="button" onClick={handleShare} className="text-foreground" aria-label="공유하기">
            <Share2 className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => {
              // 이미 찜한 상태(해제)는 항상 허용하되, 예약 불가능한 투어는 새로 찜하지 못하게 막는다.
              if (!bookmarked && isBookingBlocked) {
                toast({
                  title: "찜할 수 없는 투어예요",
                  description: "예약이 마감/취소되었거나 정지된 투어는 위시리스트에 담을 수 없습니다.",
                  variant: "destructive",
                });
                return;
              }
              toggleBookmark(tour.id);
            }}
            className="text-foreground"
            aria-label="찜하기"
          >
            <Bookmark className={cn("h-5 w-5", bookmarked && "fill-primary text-primary")} />
          </button>
        </div>
      </header>

      {isSample && (
        <div className="mx-auto w-full max-w-md px-4 pt-4 md:max-w-6xl md:px-6">
          <div className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
            <strong>예시 투어입니다.</strong> 서비스 화면을 보여드리기 위한 샘플이라 실제로 예약할 수 없어요.
          </div>
        </div>
      )}
      <main className="mx-auto w-full max-w-md px-4 py-5 md:grid md:max-w-6xl md:grid-cols-[minmax(0,1fr)_360px] md:items-start md:gap-8 md:px-6 md:py-8">
       <div className="space-y-6">
        {isBookingBlocked && (
          <div className={cn("flex items-start gap-2 rounded-xl border p-3 text-sm", canWait ? "border-primary/30 bg-primary/10 text-foreground" : "border-destructive/30 bg-destructive/10 text-destructive")}>
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              {tour.adminStatus === "suspended"
                ? "관리자에 의해 정지된 투어입니다. 예약을 받을 수 없습니다."
                : tour.adminStatus === "held"
                ? "관리자 검토로 보류중인 투어입니다. 검토가 끝날 때까지 예약을 받을 수 없습니다."
                : tour.cancelledAt
                ? "취소된 투어입니다. 예약을 받을 수 없습니다."
                : canWait
                ? "정원이 다 찼어요. 취소 자리가 나면 순서대로 알려드려요."
                : "모집이 마감된 투어입니다. 더 이상 예약을 받을 수 없습니다."}
            </span>
          </div>
        )}
        {myBooking && (
          <Link
            to={`/chat/${tour.id}`}
            className="flex items-center gap-2 rounded-xl border border-primary/30 bg-secondary/40 p-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary"
          >
            <MessageCircle className="h-4 w-4 shrink-0 text-primary" />
            예약한 투어예요 · 대시보드 바로가기
          </Link>
        )}

        <TourGallery mainImageUrl={tour.mainImageUrl} galleryUrls={tour.galleryUrls} title={tour.title} />

        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {tour.activityTypes.map((t) => (
              <Badge key={t} className={cn("border-0", ACTIVITY_BADGE_CLASS[t])}>
                {ACTIVITY_LABEL[t]}
              </Badge>
            ))}
            {departureConfirmed && <Badge className="border-0 bg-success/15 text-success">출발확정</Badge>}
            {!isBookingBlocked && seats === "few" && (
              <Badge className="border-0 bg-destructive/10 text-destructive">{seatsLeft(tour, confirmedCount)}자리 남음</Badge>
            )}
            <Badge variant="secondary">{tourLevelLabel({ certificationLevel: tour.certificationLevel, minLogCount: 0 })}</Badge>
            {tour.minLogCount != null && tour.minLogCount > 0 && (
              <Badge variant="outline">로그수 {tour.minLogCount}회 이상</Badge>
            )}
          </div>
          <h2 className="text-xl font-bold text-foreground">{tour.title}</h2>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
            <span>{tour.country} · {tour.site}</span>
            {tourReviews.length > 0 && (
              <span className="flex items-center gap-1 text-foreground">
                <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                <span className="font-semibold">{averageRating.toFixed(1)}</span>
                <span className="text-xs text-muted-foreground">({tourReviews.length}개 후기)</span>
              </span>
            )}
          </div>
        </div>

        <TourSummaryStrip tour={tour} joined={confirmedCount} />

        {conditionFacts(tour).length > 0 && (
          <ul className="flex flex-wrap gap-1.5" aria-label="다이빙 조건">
            {conditionFacts(tour).map((f) => (
              <li key={f} className="rounded-full border border-border bg-card px-3 py-1 text-[12.5px] font-semibold text-foreground">{f}</li>
            ))}
          </ul>
        )}

        <ReviewPhotoStrip tourId={tour.id} instructorId={tour.instructorId} />

        <TourDetailTabs tabs={detailTabs} />

        <div id="tab-meet" className="grid scroll-mt-28 grid-cols-1 gap-3 rounded-xl border border-primary/20 bg-card p-4 text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarDays className="h-4 w-4" />
            {formatDateRangeKR(tour.startDate, tour.endDate)}
          </div>
          <SeasonHint text={`${tour.title} ${tour.country} ${tour.site}`} startDate={tour.startDate} />
          {(tour.meetingPoint || tour.meetingTime) && (
            <div className="col-span-2 flex items-start gap-2 border-t border-primary/20 pt-2 text-muted-foreground">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                {tour.meetingPoint}
                {tour.meetingPoint && tour.meetingTime ? " · " : ""}
                {tour.meetingTime}
              </span>
            </div>
          )}
          <div className="col-span-2 border-t border-primary/20 pt-2 text-xs text-warning-foreground">
            모집 마감일: {formatDateKR(tour.recruitmentDeadline)}까지
          </div>
        </div>

        {/* 투어 하이라이트 — 강사가 등록한 특징 태그 + 소규모/전담 케어 등 실제 데이터 기반 요약 */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">투어 하이라이트</h3>
          <div className="grid grid-cols-2 gap-2">
            {highlightItems.map((item, i) => {
              const Icon = item.icon;
              return (
                <div key={i} className="flex items-center gap-2 rounded-xl border border-border bg-card p-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-foreground">{item.label}</p>
                    <p className="truncate text-[11px] text-muted-foreground">{item.sub}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 담당 강사 본인이 자신의 투어를 볼 때만: 누가 예약했는지 이름/나이/성별/흡연·코골이 여부를 보여준다. */}
        {tour.instructorId === currentInstructorId && (
          <div className="space-y-2">
            <h3 className="text-sm font-semibold text-foreground">
              참가자 목록 ({confirmedCount}/{tour.maxParticipants}명)
            </h3>
            <div className="space-y-1.5">
              {bookings
                .filter((b) => b.tourId === tour.id && b.status === "confirmed")
                .map((b) => {
                  const diverProfile = diverProfiles.find((p) => p.id === b.diverId);
                  const age = diverProfile?.birthDate ? calculateAge(diverProfile.birthDate) : undefined;
                  return (
                    <div
                      key={b.id}
                      className="space-y-1.5 rounded-lg border border-border bg-card px-3 py-2 text-sm"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-foreground">
                          {b.diverName}
                          {age != null ? ` ${age}세` : ""} · {b.gender === "male" ? "남" : "여"}
                          {b.participantCount > 1 ? ` · 본인 포함 ${b.participantCount}명` : ""}
                        </span>
                        <span className="flex gap-1">
                          {b.smoking && (
                            <Badge variant="outline" className="text-[10px]">
                              흡연
                            </Badge>
                          )}
                          {b.snoring && (
                            <Badge variant="outline" className="text-[10px]">
                              코골이
                            </Badge>
                          )}
                        </span>
                      </div>
                      {/* 동반자별 상세 정보(companions)가 있으면 한 명씩 풀어서 보여주고,
                          예전 예약처럼 companions 없이 companionNames 텍스트만 있으면 그걸로 대신한다. */}
                      {b.companions && b.companions.length > 0 ? (
                        <div className="space-y-1 border-t border-border pt-1.5">
                          {b.companions.map((c, i) => (
                            <div key={i} className="flex items-center justify-between text-xs text-muted-foreground">
                              <span>
                                동반자 {i + 1} · {c.name} · {c.gender === "female" ? "여" : "남"}
                              </span>
                              <span className="flex gap-1">
                                {c.smoking && (
                                  <Badge variant="outline" className="text-[9px]">
                                    흡연
                                  </Badge>
                                )}
                                {c.snoring && (
                                  <Badge variant="outline" className="text-[9px]">
                                    코골이
                                  </Badge>
                                )}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        b.companionNames && (
                          <p className="text-xs text-muted-foreground">동반자: {b.companionNames}</p>
                        )
                      )}
                    </div>
                  );
                })}
              {confirmedCount === 0 && (
                <p className="text-xs text-muted-foreground">아직 예약한 참가자가 없습니다.</p>
              )}
            </div>
          </div>
        )}

        {/* 1) 담당 강사 프로필 */}
        <div id="tab-instructor" className="scroll-mt-28">
          <InstructorTrustCard instructor={instructor} />
        </div>

        {/* 1-1) 항공편 정보 (강사가 입력한 경우에만 노출) */}
        <TourFlightsBlock tourId={tour.id} fallback={tour.flightInfo} />

        {/* 2) 투어 소개 */}
        <div id="tab-intro" className="scroll-mt-28 space-y-2 rounded-xl border border-border bg-card p-4">
          <h3 className="text-sm font-semibold text-foreground">투어 소개</h3>
          <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
            {tour.description}
          </p>
        </div>

        {/* 2-1) 일자별 일정 (강사가 투어 생성 시 등록한 일정) */}
        {tour.itineraryDays && tour.itineraryDays.length > 0 && (
          <div id="tab-itinerary" className="scroll-mt-28 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-foreground">일자별 일정</h3>
              <button
                type="button"
                onClick={() => setTripShareOpen(true)}
                className="flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-medium text-foreground hover:bg-secondary"
              >
                <ImageDown className="h-3.5 w-3.5" />
                일정 이미지로 공유
              </button>
            </div>
            <div className="rounded-xl border border-border bg-card p-4">
              <ItineraryTimeline days={tour.itineraryDays} />
            </div>
          </div>
        )}

        <TripShareDialog tour={tour} open={tripShareOpen} onOpenChange={setTripShareOpen} showCalendar={Boolean(myBooking)} />

        {/* 3) 예약된 센터 소개 */}
        {diveCenter && <DiveCenterCard diveCenter={diveCenter} />}
        {center && <TourCenterCard center={center} />}

        {/* 4) 강사 추천 준비물 — 포함/불포함보다 먼저, 눈에 띄게 노출 */}
        {tour.prepNotes && (
          <div className="space-y-2 rounded-xl border-2 border-primary bg-primary/10 p-4 shadow-sm">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
                <Backpack className="h-4 w-4" />
              </span>
              <h3 className="text-sm font-bold text-primary">강사 추천 준비물</h3>
              <Badge className="bg-primary text-primary-foreground">필독</Badge>
            </div>
            <p className="whitespace-pre-line text-sm font-medium leading-relaxed text-foreground">{tour.prepNotes}</p>
          </div>
        )}

        <EligibilityCheckCard tour={tour} />
        <CostAtAGlanceCard tour={tour} />

        {/* 5) 포함 및 불포함 사항 */}
        <div id="tab-incl" className="scroll-mt-28">
          <InclusionsExclusionsCard inclusions={tour.inclusions} exclusions={tour.exclusions} />
        </div>

        <TourOptionsSelector
          options={tour.customOptions}
          selectedIds={selectedOptionIds}
          onChange={setSelectedOptionIds}
        />

        <div id="tab-reviews" className="scroll-mt-28">
          <ReviewList tourId={tour.id} />
        </div>

        <div id="tab-notice" className="scroll-mt-28">
          <TourNotice tour={tour} />
        </div>

        <div id="tab-refund" className="scroll-mt-28 space-y-2">
          <h3 className="text-sm font-semibold text-foreground">취소·환불 및 안전 규정</h3>
          <div className="space-y-1.5 rounded-xl border border-border bg-card p-4 text-[13px] leading-relaxed text-muted-foreground">
            {CANCELLATION_POLICY_LINES.map((line) => (
              <p key={line}>{line}</p>
            ))}
            <p className="pt-1 text-xs">{CANCELLATION_POLICY_NOTE}</p>
          </div>
          <PolicyDisclosure />
        </div>
       </div>

        {/* 데스크톱 전용 예약 카드 — 스크롤해도 따라오는 sticky. 모바일에서는 아래 고정 바가 이 역할을 한다. */}
        <aside className="hidden md:block md:sticky md:top-20">
          <div className="space-y-4 rounded-2xl border border-primary/20 bg-card p-5 shadow-sm">
            <div>
              <p className="text-xs text-muted-foreground">
                {party}명 · 수수료 포함{selectedOptionsTotal > 0 ? " · 옵션 포함" : ""}
              </p>
              <p className="text-2xl font-bold text-primary">{formatKRW(estimatedTotal)}</p>
              {party > 1 && <p className="text-xs text-muted-foreground">1인 {formatKRW(displayTotal)}</p>}
            </div>
            {!isBookingBlocked && !alreadyBooked && <PartySizeStepper value={party} max={maxParty} onChange={setPartySize} />}
            <div className="space-y-2 border-t border-border pt-3 text-sm text-muted-foreground">
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 shrink-0" />
                {formatDateRangeKR(tour.startDate, tour.endDate)}
              </div>
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 shrink-0" />
                {confirmedCount}/{tour.maxParticipants}명 모집
              </div>
              <div className="text-xs text-warning-foreground">
                모집 마감일: {formatDateKR(tour.recruitmentDeadline)}까지
              </div>
            </div>
            {canWait ? (
              <WaitlistButton tourId={tour.id} isLoggedIn={isLoggedIn} />
            ) : (
            <Button
              variant="cta"
              size="lg"
              className="w-full"
              onClick={handleBookNow}
              disabled={isBookingBlocked || alreadyBooked}
            >
              {isSample ? "예시 투어" : isBookingBlocked ? "예약 불가" : alreadyBooked ? "이미 예약함" : "예약하기"}
            </Button>
            )}
          </div>
        </aside>
        <BusinessFooter />
      </main>

      <div
        className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md space-y-2 border-t border-border bg-card/95 px-4 pt-3 backdrop-blur md:hidden"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">
              {party}명 · 수수료 포함{selectedOptionsTotal > 0 ? " · 옵션 포함" : ""}
            </p>
            <p className="whitespace-nowrap text-lg font-bold text-primary">{formatKRW(estimatedTotal)}</p>
          </div>
          {!isBookingBlocked && !alreadyBooked && <PartySizeStepper value={party} max={maxParty} onChange={setPartySize} />}
        </div>
        {canWait ? (
          <WaitlistButton tourId={tour.id} isLoggedIn={isLoggedIn} />
        ) : (
        <Button variant="cta" size="lg" className="w-full" onClick={handleBookNow} disabled={isBookingBlocked || alreadyBooked}>
          {isSample ? "예시 투어" : isBookingBlocked ? "예약 불가" : alreadyBooked ? "이미 예약함" : "예약하기"}
        </Button>
        )}
      </div>
    </div>
  );
};

export default TourDetail;
