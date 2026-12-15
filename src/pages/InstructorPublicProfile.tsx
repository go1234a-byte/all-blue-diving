import { usePageMeta, toDescription } from "@/hooks/usePageMeta";
import { useMemo, useState } from "react";
import { instructorDisplayName } from "@/lib/instructorName";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Ban,
  Bookmark,
  CalendarCheck,
  Clock,
  Facebook,
  Flag,
  Globe2,
  Images,
  Instagram,
  Languages,
  Link2,
  MapPin,
  MessageCircleOff,
  Newspaper,
  Repeat,
  ShieldCheck,
  Star,
  TrendingDown,
  Users,
  Youtube,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { BottomNav } from "@/components/layout/BottomNav";
import { VerifiedBadge } from "@/components/tour/VerifiedBadge";
import { DocumentViewButton } from "@/components/admin/DocumentViewButton";
import { useAppData } from "@/contexts/AppDataContext";
import { useRole } from "@/contexts/RoleContext";
import { SupportTicketForm } from "@/components/support/SupportTicketForm";
import { useToast } from "@/hooks/use-toast";
import { formatDateKR, formatDateRangeKR, isPastDate } from "@/lib/dates";
import { maskAccountNumber, maskName } from "@/lib/masking";
import { cn } from "@/lib/utils";
import type { ChatMessage } from "@/types";
import { CHAT_ENABLED } from "@/lib/features";

/** '영구정지' 버튼으로 즉시 계정을 정지할 때 함께 기록되는 경고 횟수 값(기록용) —
 * 경고 누적만으로는 자동 정지되지 않는다(QA #39 대응 시 2회 자동 영구정지 로직은 제거함).
 * AdminInstructorsPage.tsx와 동일 기준. */
const PERMANENT_BAN_THRESHOLD = 2;
/** 경고 누적이 이 값 이상이면 신규 투어 생성 기능이 제한된다(InstructorConsole.tsx에서 처리).
 * 계정 자체는 정지되지 않는다 — 즉시 정지하려면 '영구정지' 버튼을 사용한다.
 * AdminInstructorsPage.tsx와 동일 기준. */
const FEATURE_RESTRICTION_THRESHOLD = 5;

/** 응답률/응답속도 — 다이버 메시지 이후 강사가 실제로 답장했는지, 얼마나 빨리 답했는지 채팅 로그로부터 계산. */
function computeResponseStats(messages: ChatMessage[], instructorProfileId: string) {
  const byTour = new Map<string, ChatMessage[]>();
  messages.forEach((m) => {
    if (!byTour.has(m.tourId)) byTour.set(m.tourId, []);
    byTour.get(m.tourId)!.push(m);
  });

  let diverMsgCount = 0;
  let answeredCount = 0;
  const responseDeltasHours: number[] = [];

  byTour.forEach((msgs) => {
    const sorted = [...msgs].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
    sorted.forEach((m, i) => {
      if (m.senderRole !== "diver") return;
      diverMsgCount += 1;
      const reply = sorted
        .slice(i + 1)
        .find((next) => next.senderRole === "instructor" && next.senderProfileId === instructorProfileId);
      if (reply) {
        answeredCount += 1;
        const deltaHours =
          (new Date(reply.createdAt).getTime() - new Date(m.createdAt).getTime()) / (1000 * 60 * 60);
        responseDeltasHours.push(deltaHours);
      }
    });
  });

  const responseRate = diverMsgCount > 0 ? Math.round((answeredCount / diverMsgCount) * 100) : null;
  const avgResponseHours =
    responseDeltasHours.length > 0
      ? responseDeltasHours.reduce((sum, v) => sum + v, 0) / responseDeltasHours.length
      : null;

  return { responseRate, avgResponseHours };
}

function formatResponseSpeed(hours: number | null): string {
  if (hours === null) return "데이터 없음";
  if (hours < 1) return `평균 ${Math.max(1, Math.round(hours * 60))}분 이내`;
  if (hours < 24) return `평균 ${Math.round(hours)}시간 이내`;
  return `평균 ${Math.round(hours / 24)}일 이내`;
}

const InstructorPublicProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    getInstructorById,
    getInstructorProfileById,
    tours,
    bookings,
    chatMessages,
    publicProfiles,
    getReviewsByInstructorId,
    setInstructorPenalty,
    setProfileStatus,
    setTourAdminStatus,
    toggleInstructorBookmark,
    isInstructorBookmarked,
    instructorsLoading,
  } = useAppData();
  const { role, currentDiverId } = useRole();
  const { toast } = useToast();
  const isAdmin = role === "admin";
  const [banDialogOpen, setBanDialogOpen] = useState(false);
  // 다이버가 이 강사를 신고할 수 있는 진입점 — 예전에는 강사 프로필 화면 어디에도
  // 신고 버튼이 없어서, 고객센터 화면까지 직접 찾아가 "신고" 탭을 스스로 골라야만 했다.
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [endToursToo, setEndToursToo] = useState(true);
  // "경고 부여" 사유 입력 임시 상태
  const [warnReasonDraft, setWarnReasonDraft] = useState("");

  const instructor = id ? getInstructorById(id) : undefined;

  usePageMeta(
    instructor
      ? {
          title: `${instructorDisplayName(instructor)} 강사 프로필`,
          description:
            toDescription(instructor.bio) ??
            `${[instructor.agency, instructor.level].filter(Boolean).join(" ")} ${instructorDisplayName(instructor)} 강사의 다이빙 투어와 후기를 ALL BLUE에서 확인해보세요.`.trim(),
          path: `/instructor/${instructor.id}/profile`,
          image: instructor.avatarUrl,
          // 인증되지 않은 강사 프로필은 사이트맵에서도 빠져 있다 — 색인도 막는다.
          noindex: !instructor.verified,
        }
      : null,
  );

  const myTours = useMemo(
    () => (instructor ? tours.filter((t) => t.instructorId === instructor.id) : []),
    [tours, instructor],
  );
  const myTourIds = useMemo(() => new Set(myTours.map((t) => t.id)), [myTours]);

  const myBookings = useMemo(
    () => bookings.filter((b) => myTourIds.has(b.tourId)),
    [bookings, myTourIds],
  );

  const upcomingTours = useMemo(
    () => myTours.filter((t) => !isPastDate(t.endDate)).sort((a, b) => a.startDate.localeCompare(b.startDate)),
    [myTours],
  );
  const completedTours = useMemo(
    () => myTours.filter((t) => isPastDate(t.endDate)).sort((a, b) => b.startDate.localeCompare(a.startDate)),
    [myTours],
  );

  const activeCountries = useMemo(
    () => Array.from(new Set(myTours.map((t) => t.country))).filter(Boolean),
    [myTours],
  );
  const activeSites = useMemo(
    () => Array.from(new Set(myTours.map((t) => t.site))).filter(Boolean),
    [myTours],
  );

  // 정지 상태 표시는 방문자 누구나 봐야 하므로 이름/역할/상태만 담긴 공개용 프로필(publicProfiles)에서 조회한다.
  const linkedProfile = instructor ? publicProfiles.find((p) => p.id === instructor.profileId) : undefined;
  const isBanned = linkedProfile?.status === "suspended";
  // 관리자 전용 — 은행/계좌/신분증/통장사본 등 민감정보가 실제로 담긴 profile.
  // (publicProfiles/linkedProfile은 profiles_directory 마스킹 뷰라 관리자가 아니면
  // 애초에 값이 비어 있고, 관리자라도 is_profile_staff_for 조건 통과 시에만 값이 채워진다.)
  const documentProfile = instructor ? getInstructorProfileById(instructor.profileId) : undefined;

  const handleWarn = async () => {
    if (!instructor) return;
    const reason = warnReasonDraft.trim();
    if (!reason) {
      toast({ title: "패널티 사유를 입력해주세요", variant: "destructive" });
      return;
    }
    const next = instructor.penaltyCount + 1;
    try {
      await setInstructorPenalty(instructor.id, next, reason);
      setWarnReasonDraft("");
      if (next >= FEATURE_RESTRICTION_THRESHOLD) {
        toast({
          title: `${instructor.name} 강사에게 경고를 부여했습니다 (${next}회) — 신규 투어 생성 기능이 제한됩니다.`,
          variant: "destructive",
        });
      } else {
        toast({ title: `${instructor.name} 강사에게 경고를 부여했습니다 (${next}회).` });
      }
    } catch (err) {
      toast({
        title: "경고 부여에 실패했습니다",
        description: err instanceof Error ? err.message : "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      });
    }
  };

  const handleClearWarning = async () => {
    if (!instructor) return;
    try {
      await setInstructorPenalty(instructor.id, 0);
      toast({ title: `${instructor.name} 강사의 경고를 모두 해제했습니다.` });
    } catch (err) {
      toast({
        title: "경고 해제에 실패했습니다",
        description: err instanceof Error ? err.message : "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      });
    }
  };

  const handlePermanentBanConfirm = async () => {
    if (!instructor) return;
    try {
      await setInstructorPenalty(instructor.id, PERMANENT_BAN_THRESHOLD);
      await setProfileStatus(instructor.profileId, "suspended");
      if (endToursToo) {
        await Promise.all(upcomingTours.map((t) => setTourAdminStatus(t.id, "suspended")));
      }
      toast({
        title: `${instructor.name} 강사를 영구정지 처리했습니다.${
          endToursToo && upcomingTours.length > 0 ? ` (예정된 투어 ${upcomingTours.length}건도 함께 정지)` : ""
        }`,
        variant: "destructive",
      });
      setBanDialogOpen(false);
    } catch (err) {
      toast({
        title: "영구정지 처리에 실패했습니다",
        description: err instanceof Error ? err.message : "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      });
    }
  };

  const handleReinstate = async () => {
    if (!instructor) return;
    try {
      await setInstructorPenalty(instructor.id, 0);
      await setProfileStatus(instructor.profileId, "active");
      toast({ title: `${instructor.name} 강사의 영구정지를 해제했습니다.` });
    } catch (err) {
      toast({
        title: "영구정지 해제에 실패했습니다",
        description: err instanceof Error ? err.message : "잠시 후 다시 시도해주세요.",
        variant: "destructive",
      });
    }
  };

  const reviews = instructor ? getReviewsByInstructorId(instructor.id) : [];
  const avgRating = reviews.length > 0 ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length : 0;

  // 확정 예약 건수가 아니라 실제 참가 인원(그룹예약의 participant_count 합 + 관리자 수동추가
  // 인원)을 더해야 한다 — 건수로만 세면 한 예약에 동반자가 여러 명인 경우(그룹예약)나 전화/
  // 현장 접수로 수동 추가된 인원이 실제보다 적게 집계된다(InstructorChatPanel과 동일한 유형의
  // 버그였다).
  const totalParticipants =
    myBookings
      .filter((b) => b.status === "confirmed")
      .reduce((sum, b) => sum + b.participantCount, 0) +
    myTours.reduce((sum, t) => sum + t.manualParticipantCount, 0);

  const cancellationRate = useMemo(() => {
    if (myBookings.length === 0) return null;
    const cancelled = myBookings.filter((b) => b.status === "cancelled").length;
    return Math.round((cancelled / myBookings.length) * 100);
  }, [myBookings]);

  // 재예약률 — 이 강사의 투어를 확정 예약한 적 있는 다이버 중, 2회 이상 예약한 다이버의 비율.
  const rebookingRate = useMemo(() => {
    const confirmed = myBookings.filter((b) => b.status === "confirmed");
    const byDiver = new Map<string, number>();
    confirmed.forEach((b) => byDiver.set(b.diverId, (byDiver.get(b.diverId) ?? 0) + 1));
    if (byDiver.size === 0) return null;
    const repeatDivers = Array.from(byDiver.values()).filter((count) => count > 1).length;
    return Math.round((repeatDivers / byDiver.size) * 100);
  }, [myBookings]);

  // 갤러리 — 이 강사의 투어 대표/갤러리 사진(강사 업로드)과 후기 사진(회원 업로드)을 한 데 모아 보여준다.
  const galleryImages = useMemo(() => {
    // 최신순 정렬 후 취합 — 투어 사진은 투어 생성일, 후기 사진은 후기 작성일 기준 내림차순.
    const sortedTours = [...myTours].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const sortedReviews = [...reviews].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    const tourPhotos = sortedTours.flatMap((t) => [t.mainImageUrl, ...(t.galleryUrls ?? [])]).filter(Boolean);
    const reviewPhotos = sortedReviews.flatMap((r) => r.photos ?? []);
    return Array.from(new Set([...tourPhotos, ...reviewPhotos])).slice(0, 30);
  }, [myTours, reviews]);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const { responseRate, avgResponseHours } = useMemo(() => {
    if (!instructor) return { responseRate: null, avgResponseHours: null };
    const myMessages = chatMessages.filter((m) => myTourIds.has(m.tourId));
    return computeResponseStats(myMessages, instructor.id);
  }, [chatMessages, myTourIds, instructor]);

  const lastActiveAt = useMemo(() => {
    if (!instructor) return undefined;
    const myInstructorMessages = chatMessages.filter(
      (m) => myTourIds.has(m.tourId) && m.senderRole === "instructor" && m.senderProfileId === instructor.id,
    );
    if (myInstructorMessages.length === 0) return undefined;
    return myInstructorMessages.reduce(
      (latest, m) => (m.createdAt > latest ? m.createdAt : latest),
      myInstructorMessages[0].createdAt,
    );
  }, [chatMessages, myTourIds, instructor]);

  if (instructorsLoading && !instructor) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 bg-gradient-surface p-6 text-center">
        <p className="text-sm text-muted-foreground">불러오는 중...</p>
      </div>
    );
  }

  if (!instructor) {
    return (
      <div className="flex min-h-full flex-col items-center justify-center gap-3 bg-gradient-surface p-6 text-center">
        <MessageCircleOff className="h-8 w-8 text-muted-foreground" />
        <p className="text-sm text-muted-foreground">강사 프로필을 찾을 수 없습니다.</p>
        <Link to="/" className="text-sm font-medium text-primary underline underline-offset-4">
          홈으로 돌아가기
        </Link>
        <BottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-full bg-gradient-surface pb-24 md:pb-12">
      <header
        className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-3 px-4 md:max-w-4xl md:px-6">
          <button type="button" onClick={() => navigate(-1)} className="text-foreground" aria-label="뒤로가기">
            <ArrowLeft className="h-5 w-5" />
          </button>
          <h1 className="line-clamp-1 flex-1 text-base font-semibold text-foreground">강사 프로필</h1>
          {instructor && (
            <button
              type="button"
              onClick={() => toggleInstructorBookmark(instructor.id)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-secondary"
              aria-label="강사 찜하기"
            >
              <Bookmark
                className={cn(
                  "h-5 w-5",
                  isInstructorBookmarked(instructor.id) ? "fill-primary text-primary" : "text-foreground",
                )}
              />
            </button>
          )}
          {instructor && role === "public" && currentDiverId && (
            <button
              type="button"
              onClick={() => setReportDialogOpen(true)}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full hover:bg-secondary"
              aria-label="강사 신고하기"
            >
              <Flag className="h-5 w-5 text-foreground" />
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md space-y-4 px-4 py-4 md:max-w-4xl md:px-6">
        {/* 프로필 헤더 */}
        <Card className="border-primary/20 bg-card">
          <CardContent className="space-y-3 p-4">
            <div className="flex items-start justify-between">
              {instructor.verified && <VerifiedBadge size="md" />}
            </div>
            <div className="flex items-center gap-3">
              <Avatar className="h-16 w-16 border border-border">
                <AvatarImage src={instructor.avatarUrl} alt={instructor.name} />
                <AvatarFallback className="bg-primary text-xl font-bold text-primary-foreground">
                  {instructor.name[0]}
                </AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-base font-semibold text-foreground">{instructorDisplayName(instructor)} 강사</p>
                  {instructor.agency && (
                    <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                      {instructor.agency}
                    </Badge>
                  )}
                </div>
                {(instructor.agency || instructor.level) && (
                  <p className="text-xs font-medium text-primary">
                    {[instructor.agency, instructor.level].filter(Boolean).join(" ")}
                  </p>
                )}
                {reviews.length > 0 && (
                  <p className="flex items-center gap-1 pt-0.5 text-xs font-medium text-foreground">
                    <Star className="h-3.5 w-3.5 fill-warning text-warning" />
                    {avgRating.toFixed(1)} · 후기 {reviews.length}개
                  </p>
                )}
                <p className="pt-0.5 text-xs text-muted-foreground">
                  {instructor.totalLogs.toLocaleString()}+ Dives · {myTours.length} Tours · {instructor.experienceYears}년 경력
                </p>
              </div>
            </div>
            {instructor.bio && (
              <p className="whitespace-pre-line break-keep text-sm text-muted-foreground">{instructor.bio}</p>
            )}
            {instructor.specialtyTags && instructor.specialtyTags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {instructor.specialtyTags.map((tag) => (
                  <Badge key={tag} variant="secondary" className="text-[10px]">
                    {tag}
                  </Badge>
                ))}
              </div>
            )}
            {instructor.languages && instructor.languages.length > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Languages className="h-3.5 w-3.5 text-primary" />
                {instructor.languages.join(", ")}
              </p>
            )}
            {(activeCountries.length > 0 || activeSites.length > 0) && (
              <p className="flex items-start gap-1.5 break-keep text-xs text-muted-foreground">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  {activeCountries.length > 0 && `활동 국가: ${activeCountries.join(", ")}`}
                  {activeCountries.length > 0 && activeSites.length > 0 && " · "}
                  {activeSites.length > 0 && `활동 지역: ${activeSites.join(", ")}`}
                </span>
              </p>
            )}
            {(instructor.snsInstagram || instructor.snsYoutube || instructor.snsFacebook || instructor.snsBlog || instructor.snsHomepage) && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {instructor.snsInstagram && (
                  <a href={instructor.snsInstagram} target="_blank" rel="noreferrer" aria-label="Instagram" className="text-muted-foreground hover:text-primary">
                    <Instagram className="h-4 w-4" />
                  </a>
                )}
                {instructor.snsYoutube && (
                  <a href={instructor.snsYoutube} target="_blank" rel="noreferrer" aria-label="YouTube" className="text-muted-foreground hover:text-primary">
                    <Youtube className="h-4 w-4" />
                  </a>
                )}
                {instructor.snsFacebook && (
                  <a href={instructor.snsFacebook} target="_blank" rel="noreferrer" aria-label="Facebook" className="text-muted-foreground hover:text-primary">
                    <Facebook className="h-4 w-4" />
                  </a>
                )}
                {instructor.snsBlog && (
                  <a href={instructor.snsBlog} target="_blank" rel="noreferrer" aria-label="블로그" className="text-muted-foreground hover:text-primary">
                    <Newspaper className="h-4 w-4" />
                  </a>
                )}
                {instructor.snsHomepage && (
                  <a href={instructor.snsHomepage} target="_blank" rel="noreferrer" aria-label="홈페이지" className="text-muted-foreground hover:text-primary">
                    <Link2 className="h-4 w-4" />
                  </a>
                )}
              </div>
            )}
            {(instructor.teachingPhilosophy || instructor.favoriteDiving) && (
              <div className="space-y-1.5 rounded-lg bg-secondary/40 p-2.5">
                {instructor.teachingPhilosophy && (
                  <p className="text-xs text-foreground">
                    <span className="font-semibold text-primary">교육 철학 </span>
                    {instructor.teachingPhilosophy}
                  </p>
                )}
                {instructor.favoriteDiving && (
                  <p className="text-xs text-foreground">
                    <span className="font-semibold text-primary">좋아하는 다이빙 </span>
                    {instructor.favoriteDiving}
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* 안전 패널티 유무 — 다이버/강사 등 모든 방문자에게 노출 (패널티가 있는 경우에만 표시) */}
        {instructor.penaltyCount > 0 && (
          <Card className="border-destructive/30 bg-destructive/5">
            <CardContent className="space-y-1 p-4">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-destructive">
                <AlertTriangle className="h-3.5 w-3.5" />
                안전 패널티 누적 {instructor.penaltyCount}회
              </p>
              <p className="text-xs text-muted-foreground">
                {instructor.penaltyReason ? `사유: ${instructor.penaltyReason}` : "사유가 등록되지 않았습니다."}
              </p>
            </CardContent>
          </Card>
        )}

        {/* 관리자 전용 — 제출 서류 열람. 예전에는 강사 승인 대기열(InstructorApplicationQueue)에서만
            서류를 볼 수 있어서, 일단 인증된 강사는 나중에 서류를 다시 확인할 방법이 없었다.
            강사 상세 프로필 어디서든(인증 여부와 무관하게) 관리자가 서류를 열람할 수 있게 한다. */}
        {isAdmin && (
          <Card className="border-primary/30">
            <CardContent className="space-y-2.5 p-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-foreground">제출 서류 (관리자 전용)</h3>
                {instructor.documentsPendingReview && (
                  <Badge variant="secondary" className="text-[10px]">
                    수정요청 확인중
                  </Badge>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <DocumentViewButton path={documentProfile?.idDocumentPath} label="신분증 사본" />
                {(instructor.licenseFilePaths?.length ? instructor.licenseFilePaths : [undefined]).map(
                  (path, idx) => (
                    <DocumentViewButton
                      key={path ?? idx}
                      path={path}
                      label={(instructor.licenseFilePaths?.length ?? 0) > 1 ? `자격증 서류 ${idx + 1}` : "자격증 서류"}
                    />
                  ),
                )}
                <DocumentViewButton path={documentProfile?.bankbookPath} label="통장 사본" />
                <DocumentViewButton path={instructor.businessLicensePath} label="사업자등록증" />
              </div>
              <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                <span>은행: {documentProfile?.bankName || "-"}</span>
                <span>예금주: {documentProfile?.accountHolder || "-"}</span>
                <span className="col-span-2">계좌번호: {maskAccountNumber(documentProfile?.accountNumber)}</span>
              </div>
              {instructor.signatureDataUrl && (
                <div className="space-y-1">
                  <p className="text-[11px] text-muted-foreground">전자서명</p>
                  <img
                    src={instructor.signatureDataUrl}
                    alt="전자서명"
                    className="h-16 w-auto rounded border border-border bg-white"
                  />
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* 관리자 전용 — 경고/영구정지 관리 */}
        {isAdmin && (
          <Card className="border-destructive/30">
            <CardContent className="space-y-2.5 p-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  <ShieldCheck className="h-4 w-4 text-destructive" />
                  관리자 관리 도구
                </h3>
                <Badge variant={instructor.penaltyCount > 0 ? "destructive" : "outline"} className="text-[10px]">
                  경고 {instructor.penaltyCount}회
                </Badge>
              </div>

              {isBanned ? (
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button size="sm" variant="outline" className="w-full text-xs">
                      영구정지 해제
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>{instructor.name} 강사의 영구정지를 해제하시겠습니까?</AlertDialogTitle>
                      <AlertDialogDescription>
                        해제하면 경고 횟수가 0회로 초기화되고 다시 정상적으로 활동할 수 있습니다.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>취소</AlertDialogCancel>
                      <AlertDialogAction onClick={handleReinstate}>해제</AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : (
                <div className="flex gap-1.5">
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1 text-xs"
                        disabled={instructor.penaltyCount === 0}
                      >
                        경고 해제
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{instructor.name} 강사의 경고를 모두 해제하시겠습니까?</AlertDialogTitle>
                        <AlertDialogDescription>
                          누적된 경고 {instructor.penaltyCount}회가 0회로 초기화됩니다.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>취소</AlertDialogCancel>
                        <AlertDialogAction onClick={handleClearWarning}>해제</AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button size="sm" variant="outline" className="flex-1 text-xs">
                        경고 부여
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>{instructor.name} 강사에게 경고를 주시겠습니까?</AlertDialogTitle>
                        <AlertDialogDescription>
                          경고 {FEATURE_RESTRICTION_THRESHOLD}회 누적 시 신규 투어 생성 기능이 제한됩니다 (계정 정지는 아닙니다). 현재 누적 경고:{" "}
                          {instructor.penaltyCount}회
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <Textarea
                        placeholder="패널티 사유를 입력하세요 (강사 프로필에 함께 표시됩니다)"
                        value={warnReasonDraft}
                        onChange={(e) => setWarnReasonDraft(e.target.value)}
                        className="text-xs"
                      />
                      <AlertDialogFooter>
                        <AlertDialogCancel>취소</AlertDialogCancel>
                        <AlertDialogAction disabled={!warnReasonDraft.trim()} onClick={handleWarn}>
                          경고
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>

                  <Button
                    size="sm"
                    variant="destructive"
                    className="flex-1 gap-1 text-xs"
                    onClick={() => {
                      setEndToursToo(true);
                      setBanDialogOpen(true);
                    }}
                  >
                    <Ban className="h-3.5 w-3.5" />
                    영구정지
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* 신뢰 지표 */}
        <Card>
          <CardContent className="grid grid-cols-2 gap-2.5 p-4">
            <div className="flex flex-col items-center gap-0.5 rounded-lg bg-secondary px-2 py-3 text-center">
              <Award className="h-4 w-4 text-primary" />
              <span className="text-[10px] text-muted-foreground">경력</span>
              <span className="text-sm font-bold text-foreground">{instructor.experienceYears}년</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 rounded-lg bg-secondary px-2 py-3 text-center">
              <CalendarCheck className="h-4 w-4 text-primary" />
              <span className="text-[10px] text-muted-foreground">진행 투어</span>
              <span className="text-sm font-bold text-foreground">{myTours.length}회</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 rounded-lg bg-secondary px-2 py-3 text-center">
              <Users className="h-4 w-4 text-primary" />
              <span className="text-[10px] text-muted-foreground">누적 참가자</span>
              <span className="text-sm font-bold text-foreground">{totalParticipants}명</span>
            </div>
            <div className="flex flex-col items-center gap-0.5 rounded-lg bg-secondary px-2 py-3 text-center">
              <TrendingDown className="h-4 w-4 text-primary" />
              <span className="text-[10px] text-muted-foreground">취소율</span>
              <span className="text-sm font-bold text-foreground">
                {cancellationRate === null ? "-" : `${cancellationRate}%`}
              </span>
            </div>
            <div className="flex flex-col items-center gap-0.5 rounded-lg bg-secondary px-2 py-3 text-center">
              <Repeat className="h-4 w-4 text-primary" />
              <span className="text-[10px] text-muted-foreground">재예약률</span>
              <span className="text-sm font-bold text-foreground">
                {rebookingRate === null ? "-" : `${rebookingRate}%`}
              </span>
            </div>
            <div className="flex flex-col items-center gap-0.5 rounded-lg bg-secondary px-2 py-3 text-center">
              <Globe2 className="h-4 w-4 text-primary" />
              <span className="text-[10px] text-muted-foreground">{CHAT_ENABLED ? "채팅 응답률" : "응답률"}</span>
              <span className="text-sm font-bold text-foreground">
                {responseRate === null ? "-" : `${responseRate}%`}
              </span>
            </div>
            <div className="flex flex-col items-center gap-0.5 rounded-lg bg-secondary px-2 py-3 text-center">
              <Clock className="h-4 w-4 text-primary" />
              <span className="text-[10px] text-muted-foreground">응답 속도</span>
              <span className="text-[11px] font-bold leading-tight text-foreground">
                {formatResponseSpeed(avgResponseHours)}
              </span>
            </div>
          </CardContent>
          {lastActiveAt && (
            <CardContent className="pt-0 pb-3 text-center text-[11px] text-muted-foreground">
              최근 활동: {formatDateKR(lastActiveAt)}
            </CardContent>
          )}
        </Card>

        {/* 예정된 투어 */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">예정된 투어</h3>
          {upcomingTours.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">예정된 투어가 없습니다.</p>
          ) : (
            <div className="space-y-1.5">
              {upcomingTours.map((t) => (
                <Link key={t.id} to={`/tour/${t.id}`}>
                  <Card className="transition-colors hover:border-primary/40">
                    <CardContent className="flex items-center justify-between p-3">
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-sm font-medium text-foreground">{t.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {t.country} · {formatDateRangeKR(t.startDate, t.endDate)}
                        </p>
                      </div>
                      <Badge variant={t.status === "open" ? "default" : "outline"} className="shrink-0 text-[10px]">
                        {t.status === "open" ? "모집중" : "마감"}
                      </Badge>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* 완료된 투어 */}
        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">완료된 투어</h3>
          {completedTours.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">완료된 투어가 없습니다.</p>
          ) : (
            <div className="space-y-1.5">
              {completedTours.slice(0, 10).map((t) => (
                <Link key={t.id} to={`/tour/${t.id}`}>
                  <Card className="transition-colors hover:border-primary/40">
                    <CardContent className="flex items-center justify-between p-3">
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-sm font-medium text-foreground">{t.title}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {t.country} · {formatDateRangeKR(t.startDate, t.endDate)}
                        </p>
                      </div>
                      <Badge variant="secondary" className="shrink-0 text-[10px]">
                        완료
                      </Badge>
                    </CardContent>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* 갤러리 — 투어 사진(강사 업로드) + 후기 사진(회원 업로드)을 모아 보여준다 */}
        {galleryImages.length > 0 && (
          <div className="space-y-2">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Images className="h-4 w-4 text-primary" />
              갤러리
            </h3>
            <div className="grid grid-cols-3 gap-1">
              {galleryImages.map((url, i) => (
                <button
                  key={url + i}
                  type="button"
                  onClick={() => setLightboxUrl(url)}
                  className="aspect-square overflow-hidden rounded-md bg-secondary"
                >
                  <img src={url} alt={`갤러리 사진 ${i + 1}`} className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 후기 */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-foreground">후기</h3>
            {reviews.length > 0 && (
              <div className="flex items-center gap-1 text-sm">
                <Star className="h-4 w-4 fill-warning text-warning" />
                <span className="font-bold text-foreground">{avgRating.toFixed(1)}</span>
                <span className="text-xs text-muted-foreground">({reviews.length}개)</span>
              </div>
            )}
          </div>
          {reviews.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">아직 등록된 후기가 없습니다.</p>
          ) : (
            <div className="space-y-2">
              {reviews.slice(0, 20).map((review) => {
                const reviewerName = publicProfiles.find((p) => p.id === review.diverId)?.name;
                return (
                  <Card key={review.id}>
                    <CardContent className="space-y-1.5 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={
                                star <= review.rating
                                  ? "h-3.5 w-3.5 fill-warning text-warning"
                                  : "h-3.5 w-3.5 text-muted-foreground"
                              }
                            />
                          ))}
                          <span className="ml-1 text-[11px] text-muted-foreground">
                            {maskName(reviewerName ?? "다이버")}
                          </span>
                        </div>
                        <span className="text-[10px] text-muted-foreground">{formatDateKR(review.createdAt)}</span>
                      </div>
                      {review.title && <p className="text-sm font-semibold text-foreground">{review.title}</p>}
                      {review.comment && <p className="text-xs text-muted-foreground">{review.comment}</p>}
                      {review.instructorReply && (
                        <div className="ml-2 space-y-0.5 rounded-lg border-l-2 border-primary/50 bg-secondary/40 p-2">
                          <p className="text-[11px] font-semibold text-primary">강사 답글</p>
                          <p className="break-keep text-xs text-foreground">{review.instructorReply}</p>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {isAdmin && (
        <Dialog open={banDialogOpen} onOpenChange={setBanDialogOpen}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>{instructor.name} 강사를 영구정지 시키겠습니까?</DialogTitle>
            </DialogHeader>
            <p className="text-sm text-muted-foreground">
              영구정지되면 해당 강사 계정은 즉시 서비스 이용이 제한됩니다. 나중에 다시 해제할 수 있습니다.
            </p>
            {upcomingTours.length > 0 && (
              <label className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-xs">
                <Checkbox checked={endToursToo} onCheckedChange={(v) => setEndToursToo(v === true)} className="mt-0.5" />
                <span className="flex items-start gap-1.5">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-warning-foreground" />
                  <span>
                    예정된 투어 {upcomingTours.length}건도 함께 정지 처리합니다. 체크 해제 시 정지 처리 없이 강사
                    계정만 영구정지됩니다.
                  </span>
                </span>
              </label>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setBanDialogOpen(false)}>
                취소
              </Button>
              <Button variant="destructive" onClick={handlePermanentBanConfirm}>
                영구정지
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}

      <Dialog open={!!lightboxUrl} onOpenChange={(open) => !open && setLightboxUrl(null)}>
        <DialogContent className="max-w-md p-1 sm:max-w-lg">
          {lightboxUrl && <img src={lightboxUrl} alt="갤러리 확대" className="max-h-[80vh] w-full rounded-md object-contain" />}
        </DialogContent>
      </Dialog>

      {currentDiverId && (
        <Dialog open={reportDialogOpen} onOpenChange={setReportDialogOpen}>
          <DialogContent className="max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{instructor?.name ?? "강사"} 강사 신고하기</DialogTitle>
            </DialogHeader>
            <SupportTicketForm type="report" userId={currentDiverId} />
          </DialogContent>
        </Dialog>
      )}

      <BottomNav />
    </div>
  );
};

export default InstructorPublicProfile;
