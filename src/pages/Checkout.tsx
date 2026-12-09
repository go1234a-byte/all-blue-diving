import { BusinessFooter } from "@/components/layout/BusinessFooter";
import { useRef, useState } from "react";
import { useParams, useLocation, useNavigate, Link } from "react-router-dom";
import { ArrowLeft, Tag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { InclusionsExclusionsCard } from "@/components/tour/InclusionsExclusionsCard";
import { TourOptionsSelector } from "@/components/tour/TourOptionsSelector";
import { PaymentReceiptBreakdown } from "@/components/checkout/PaymentReceiptBreakdown";
import { CancellationRefundPolicyCard } from "@/components/checkout/CancellationRefundPolicyCard";
import { TossPaymentWidget, type TossPaymentWidgetHandle } from "@/components/checkout/TossPaymentWidget";
import { createPaymentOrder, PAYMENTS_BLOCKED } from "@/lib/payment";
import { PolicyDisclosure } from "@/components/policy/PolicyDisclosure";
import { useAppData } from "@/contexts/AppDataContext";
import { useRole } from "@/contexts/RoleContext";
import { computeInvoice, formatKRW, validateAndComputeCouponDiscount } from "@/lib/pricing";
import { useToast } from "@/hooks/use-toast";
import { containsObjectionable, OBJECTIONABLE_BLOCKED_MESSAGE } from "@/lib/contentModeration";
import { cn } from "@/lib/utils";
import { handleImageFallback, IMAGE_PLACEHOLDER } from "@/lib/image";
import type { CompanionInfo, Coupon, Gender } from "@/types";
import { APP_REVIEW_EMAIL, useSampleLock } from "@/hooks/useSampleLock";

interface ParticipantForm {
  /** 본인(index 0)은 항상 빈 문자열 — 동반자만 이름을 입력받는다. */
  name: string;
  gender: Gender;
  snoring: boolean;
  smoking: boolean;
  drinking: boolean;
  roomNote: string;
}

const createBlankParticipant = (): ParticipantForm => ({
  name: "",
  gender: "male",
  snoring: false,
  smoking: false,
  drinking: false,
  roomNote: "",
});

const Checkout = () => {
  const { tourId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { getTourById, getCouponByCode, toursLoading, getConfirmedParticipantCount } =
    useAppData();
  const { profile, user, currentDiverId, currentInstructorId, isLoggedIn, authLoading } = useRole();
  // 심사용 데모 계정만 테스트 결제로 예약 흐름을 끝까지 볼 수 있다. DB 트리거도 같은 기준이다.
  // 토스페이먼츠 심사 담당자용 계정 — 계약 전 테스트 키 상태에서도 결제창을 끝까지 열어 볼 수 있게 한다.
  const TOSS_REVIEW_EMAIL = "go1234a+tossreview@gmail.com";
  const reviewerEmail = user?.email?.toLowerCase();
  const paymentsBlocked =
    PAYMENTS_BLOCKED && reviewerEmail !== APP_REVIEW_EMAIL && reviewerEmail !== TOSS_REVIEW_EMAIL;
  const isLockedSample = useSampleLock();

  const tour = tourId ? getTourById(tourId) : undefined;
  const [selectedOptionIds, setSelectedOptionIds] = useState<string[]>(
    (location.state as { selectedOptionIds?: string[] } | null)?.selectedOptionIds ?? [],
  );
  // 상세에서 고른 인원(없으면 1명). 잔여 정원을 넘는 값은 결제 시점 검사(handlePay)가 다시 막는다.
  const initialParty = Math.max(1, Math.floor((location.state as { participantCount?: number } | null)?.participantCount ?? 1) || 1);
  const [participantCount, setParticipantCountState] = useState(initialParty);
  // participants[0] = 예약자 본인, participants[1..] = 동반자. 인원 수(participantCount)와
  // 항상 길이가 같도록 setParticipantCount()를 통해서만 늘리고 줄인다 — 이미 입력한 값은
  // 유지한 채로 필요한 만큼만 추가/제거한다.
  const [participants, setParticipants] = useState<ParticipantForm[]>(() => Array.from({ length: initialParty }, createBlankParticipant));
  const setParticipantCount = (updater: number | ((current: number) => number)) => {
    setParticipantCountState((current) => {
      const next = typeof updater === "function" ? updater(current) : updater;
      const clamped = Math.max(1, next);
      setParticipants((prev) => {
        if (clamped === prev.length) return prev;
        if (clamped < prev.length) return prev.slice(0, clamped);
        return [...prev, ...Array.from({ length: clamped - prev.length }, createBlankParticipant)];
      });
      return clamped;
    });
  };
  const updateParticipant = (index: number, patch: Partial<ParticipantForm>) => {
    setParticipants((prev) => prev.map((p, i) => (i === index ? { ...p, ...patch } : p)));
  };
  const [processing, setProcessing] = useState(false);
  const tossRef = useRef<TossPaymentWidgetHandle>(null);
  const [agreedToPolicy, setAgreedToPolicy] = useState(false);
  const [confirmedInclusions, setConfirmedInclusions] = useState(false);
  // 일정/장소 변경 등으로 강사·센터가 예약자에게 개별 연락해야 할 수 있음을 사전에 고지하고
  // 동의받는 체크박스. 기존에는 이런 동의 절차 없이 결제 시 입력한 연락처로 바로 연락이 갔다.
  const [contactConsent, setContactConsent] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  // 쿠폰 자체(정률/정액, 상한액 등)를 저장해두고 매 렌더마다 현재 소계 기준으로 할인액을
  // 다시 계산한다. 예전엔 적용 시점의 할인 "금액"만 고정해서 저장해서, 정률 쿠폰을 적용한
  // 뒤 인원수/옵션을 바꿔도 할인액이 그대로라 실제 %와 어긋났다.
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponMessage, setCouponMessage] = useState<string | null>(null);

  if (toursLoading && !tour) {
    return (
      <div className="flex min-h-full items-center justify-center p-6 text-sm text-muted-foreground">
        불러오는 중...
      </div>
    );
  }

  if (!tour) {
    return (
      <div className="flex min-h-full items-center justify-center p-6 text-sm text-muted-foreground">
        투어 정보를 찾을 수 없습니다.
      </div>
    );
  }

  // 주소로 직접 들어와도 샘플 투어는 결제 화면을 열지 않는다.
  if (isLockedSample(tour.title)) {
    return (
      <div className="flex min-h-full items-center justify-center p-6 text-sm text-muted-foreground">
        예시 투어는 예약할 수 없습니다.
      </div>
    );
  }

  // bookings 배열은 RLS 때문에 이 투어의 담당 강사가 아닌 다이버에게는 다른 사람 예약이 안
  // 보이므로, 잔여 정원은 반드시 공개 집계 뷰 기반 헬퍼로 계산해야 한다(안 그러면 실제로는
  // 다 찬 투어인데도 예약이 더 들어가서 정원을 초과하게 된다).
  const confirmedCount = getConfirmedParticipantCount(tour.id);
  const remainingSlots = Math.max(0, tour.maxParticipants - confirmedCount);

  const selectedOptions = tour.customOptions
    .filter((o) => o.isActive && selectedOptionIds.includes(o.id))
    .map((o) => ({ name: o.name, price: o.price * participantCount }));

  const subtotal = tour.basePrice * participantCount + selectedOptions.reduce((sum, o) => sum + o.price, 0);
  // 정률 쿠폰의 할인액은 현재 소계 기준으로 매번 다시 계산한다 — 적용 시점에 고정하면
  // 이후 인원수/옵션 변경으로 소계가 바뀌어도 할인액이 그대로 남아 실제 %와 어긋난다.
  const couponResult = appliedCoupon ? validateAndComputeCouponDiscount(appliedCoupon, subtotal) : undefined;

  const invoice = computeInvoice(
    tour.basePrice * participantCount,
    selectedOptions,
    couponResult?.valid ? { code: appliedCoupon!.code, amount: couponResult.discountAmount } : undefined,
  );

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    const coupon = await getCouponByCode(couponInput);
    const result = validateAndComputeCouponDiscount(coupon, subtotal);
    if (!result.valid || !coupon) {
      setAppliedCoupon(null);
      setCouponMessage(result.message ?? "사용할 수 없는 쿠폰입니다.");
      return;
    }
    setAppliedCoupon(coupon);
    setCouponMessage(`${formatKRW(result.discountAmount)} 할인이 적용되었습니다.`);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponMessage(null);
    setCouponInput("");
  };

  // 토스페이먼츠 결제위젯으로 결제를 시작한다. 예약(Booking)은 결제 성공 리다이렉트
  // (/payment/success)에서 서버 검증(verify-payment)을 거친 뒤 생성된다. 그래서 여기서는
  // 예약에 필요한 정보를 orderId 기준으로 로컬에 임시 저장만 하고 결제창을 띄운다.
  const handlePay = async () => {
    if (paymentsBlocked) return;
    if (currentInstructorId && tour.instructorId === currentInstructorId) {
      toast({ title: "내가 운영하는 투어예요", description: "본인 투어는 예약할 수 없습니다.", variant: "destructive" });
      return;
    }
    if (tour.adminStatus) {
      toast({
        title: tour.adminStatus === "suspended" ? "정지된 투어예요" : "보류중인 투어예요",
        description: "현재 예약을 받을 수 없는 투어입니다.",
        variant: "destructive",
      });
      return;
    }
    if (participantCount > remainingSlots) {
      toast({
        title: "잔여 정원을 초과했어요",
        description: `현재 잔여 정원은 ${remainingSlots}명입니다. 인원 수를 줄여주세요.`,
        variant: "destructive",
      });
      return;
    }
    // 로그인 세션은 있어도(isLoggedIn) profiles 조회가 아직 끝나지 않아 currentDiverId가
    // 비어있는 타이밍(막 회원가입/로그인한 직후)에 결제를 진행하면, addBooking이 실제 로그인
    // 사용자가 아닌 임시 게스트 id를 만들어 bookings에 insert하게 되고, RLS 정책
    // (bookings_insert_self: diver_id = auth.uid())에 걸려 "row-level security policy" 에러로
    // 실패한다 — 여기서 미리 막아서 원인을 알 수 있는 안내로 대체한다.
    if (!isLoggedIn || !currentDiverId) {
      toast({
        title: "로그인이 필요해요",
        description: authLoading
          ? "로그인 정보를 확인하는 중이에요. 잠시 후 다시 시도해주세요."
          : "예약을 완료하려면 로그인 후 다시 시도해주세요.",
        variant: "destructive",
      });
      if (!authLoading) {
        navigate("/auth", {
          state: {
            returnTo: `/checkout/${tour.id}`,
            returnState: { selectedOptionIds },
            reason: "booking",
          },
        });
      }
      return;
    }
    if (!tossRef.current?.ready) {
      toast({
        title: "결제 수단을 불러오는 중이에요",
        description: "잠시 후 다시 시도해주세요.",
      });
      return;
    }
    if (invoice.totalDue < 100) {
      toast({
        title: "결제 금액이 올바르지 않아요",
        description: "결제 금액은 100원 이상이어야 합니다.",
        variant: "destructive",
      });
      return;
    }
    // 룸 배정 참고사항은 강사가 그대로 읽는 텍스트이므로 채팅과 동일한 1차 필터를 통과해야 한다.
    if (containsObjectionable(participants.map((p) => p.roomNote).join(" "))) {
      toast({ title: OBJECTIONABLE_BLOCKED_MESSAGE, variant: "destructive" });
      return;
    }
    setProcessing(true);
    try {
      const self = participants[0];
      const companions: CompanionInfo[] = participants.slice(1).map((p) => ({
        name: p.name.trim(),
        gender: p.gender,
        snoring: p.snoring,
        smoking: p.smoking,
        drinking: p.drinking,
        roomNote: p.roomNote.trim() || undefined,
      }));
      // 금액은 서버가 계산한다. 주문(orderId)과 서버 금액이 화면 금액과 다르면(가격·쿠폰이 그 사이 바뀜) 결제하지 않는다.
      const { orderId, amount: serverAmount } = await createPaymentOrder({
        tourId: tour.id,
        participantCount,
        selectedOptions: invoice.selectedOptions,
        couponCode: invoice.couponCode,
        diverName: profile?.name ?? "게스트 다이버",
        gender: self.gender,
        snoring: self.snoring,
        smoking: self.smoking,
        drinking: self.drinking,
        roomNote: self.roomNote.trim() || undefined,
        companions: participantCount > 1 ? companions : undefined,
        companionNames: participantCount > 1 ? companions.map((c) => c.name).join(", ") : undefined,
      });
      if (serverAmount !== invoice.totalDue) {
        toast({
          title: "결제 금액이 바뀌었어요",
          description: "가격이나 쿠폰이 변경됐어요. 화면을 새로고침한 뒤 금액을 확인하고 다시 시도해 주세요.",
          variant: "destructive",
        });
        setProcessing(false);
        return;
      }
      await tossRef.current.requestPayment({
        orderId,
        orderName:
          participantCount > 1 ? `${tour.title} 외 ${participantCount - 1}인` : tour.title,
        successUrl: `${window.location.origin}/payment/success`,
        failUrl: `${window.location.origin}/payment/fail`,
        customerName: profile?.name ?? undefined,
      });
      // requestPayment는 결제창으로 브라우저를 이동시키므로, 성공 시 이 아래 코드는 실행되지 않는다.
    } catch (err) {
      toast({
        title: "결제를 시작하지 못했습니다",
        description: err instanceof Error ? err.message : undefined,
        variant: "destructive",
      });
      setProcessing(false);
    }
  };

  const payButton = (
    <Button
      variant="cta"
      size="lg"
      className="w-full"
      onClick={handlePay}
      disabled={
        paymentsBlocked ||
        processing ||
        authLoading ||
        !agreedToPolicy ||
        !confirmedInclusions ||
        !contactConsent ||
        participantCount > remainingSlots ||
        remainingSlots < 1
      }
    >
      {paymentsBlocked
        ? "결제 준비 중이에요"
        : processing
        ? "결제 처리 중..."
        : authLoading
          ? "로그인 정보 확인 중..."
          : !confirmedInclusions
            ? "포함/불포함 사항을 확인해주세요"
            : !agreedToPolicy
              ? "취소 및 환불 규정에 동의해주세요"
              : !contactConsent
                ? "일정/장소 변경 안내 연락에 동의해주세요"
                : `${formatKRW(invoice.totalDue)} 결제하기`}
    </Button>
  );

  return (
    <div className="min-h-full bg-gradient-surface pb-28 md:pb-8">
      <header
        className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="mx-auto flex h-14 w-full max-w-md items-center gap-3 px-4 md:max-w-4xl md:px-6">
          <Link to={`/tour/${tour.id}`} className="text-foreground">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className="text-base font-semibold text-foreground">예약 및 결제</h1>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md px-4 py-5 md:grid md:max-w-4xl md:grid-cols-[minmax(0,1fr)_320px] md:items-start md:gap-8 md:px-6 md:py-8">
      <div className="space-y-5">
        <Card>
          <CardContent className="flex gap-3 p-4">
            <img
              src={tour.mainImageUrl || IMAGE_PLACEHOLDER}
              alt={tour.title}
              onError={handleImageFallback}
              className="h-16 w-16 shrink-0 rounded-lg object-cover"
            />
            <div className="min-w-0">
              <p className="line-clamp-1 text-sm font-semibold text-foreground">{tour.title}</p>
              <p className="text-xs text-muted-foreground">{tour.country} · {tour.site}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="space-y-3 p-4">
            <h3 className="text-sm font-semibold text-foreground">예약 인원</h3>
            <p className="text-xs text-muted-foreground">
              한 번의 예약으로 본인 포함 여러 명의 자리를 한 번에 결제할 수 있어요. 잔여 정원 {remainingSlots}명.
            </p>
            <div className="flex items-center gap-3">
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={() => setParticipantCount((c) => Math.max(1, c - 1))}
                disabled={participantCount <= 1}
              >
                −
              </Button>
              <span className="w-10 text-center text-base font-semibold text-foreground">{participantCount}명</span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="h-9 w-9 shrink-0"
                onClick={() => setParticipantCount((c) => Math.min(remainingSlots || 1, c + 1))}
                disabled={participantCount >= remainingSlots}
              >
                +
              </Button>
            </div>
          </CardContent>
        </Card>

        {participants.map((p, idx) => (
          <Card key={idx}>
            <CardContent className="space-y-3 p-4">
              <h3 className="text-sm font-semibold text-foreground">
                참가자 정보 (룸 배정용) · {idx === 0 ? "예약자 본인" : `동반자 ${idx}`}
              </h3>
              {idx > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">이름 (선택)</Label>
                  <Input
                    value={p.name}
                    onChange={(e) => updateParticipant(idx, { name: e.target.value })}
                    placeholder={`동반자 ${idx} 이름 (비워두면 "동반자 ${idx}"로 저장돼요)`}
                  />
                </div>
              )}
              <div className="space-y-1.5">
                <Label>성별</Label>
                <RadioGroup
                  value={p.gender}
                  onValueChange={(v) => updateParticipant(idx, { gender: v as Gender })}
                  className="flex gap-4"
                >
                  <label className="flex items-center gap-1.5 text-sm">
                    <RadioGroupItem value="male" /> 남성
                  </label>
                  <label className="flex items-center gap-1.5 text-sm">
                    <RadioGroupItem value="female" /> 여성
                  </label>
                </RadioGroup>
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={p.snoring}
                    onChange={(e) => updateParticipant(idx, { snoring: e.target.checked })}
                  />
                  코골이 있음
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={p.smoking}
                    onChange={(e) => updateParticipant(idx, { smoking: e.target.checked })}
                  />
                  흡연자
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={p.drinking}
                    onChange={(e) => updateParticipant(idx, { drinking: e.target.checked })}
                  />
                  음주
                </label>
              </div>
              <div className="space-y-1.5 pt-1">
                <Label className="text-xs text-muted-foreground">직접 입력 (선택)</Label>
                <Textarea
                  value={p.roomNote}
                  onChange={(e) => updateParticipant(idx, { roomNote: e.target.value })}
                  placeholder="룸 배정 시 참고할 사항을 자유롭게 입력해주세요 (예: 특정 인원과 같은 방 희망 등)"
                  className="min-h-16 text-sm"
                />
              </div>
            </CardContent>
          </Card>
        ))}

        <InclusionsExclusionsCard inclusions={tour.inclusions} exclusions={tour.exclusions} />

        <TourOptionsSelector
          options={tour.customOptions}
          selectedIds={selectedOptionIds}
          onChange={setSelectedOptionIds}
        />

        <label className="flex items-start gap-2.5 rounded-xl border-2 border-primary/40 bg-card p-4 text-sm">
          <Checkbox
            checked={confirmedInclusions}
            onCheckedChange={(checked) => setConfirmedInclusions(checked === true)}
            className="mt-0.5"
          />
          <span className="text-foreground">
            <span className="font-semibold text-destructive">[필수]</span> 위 포함 및 불포함 사항을 확인했습니다.
          </span>
        </label>

        <Card>
          <CardContent className="space-y-2.5 p-4">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Tag className="h-4 w-4 text-primary" />
              쿠폰 적용
            </h3>
            {appliedCoupon ? (
              <div className="flex items-center justify-between rounded-lg border border-primary/40 bg-secondary/40 px-3 py-2">
                <span className="font-mono text-sm font-semibold text-primary">{appliedCoupon.code}</span>
                <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={handleRemoveCoupon}>
                  적용 취소
                </Button>
              </div>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={couponInput}
                  onChange={(e) => {
                    setCouponInput(e.target.value.toUpperCase());
                    // 코드를 다시 입력/삭제하는데 이전 실패 메시지가 그대로 남아있으면
                    // 방금 바꾼 내용이 평가된 것처럼 오해할 수 있어 같이 지워준다.
                    setCouponMessage(null);
                  }}
                  placeholder="쿠폰 코드 입력"
                  className="flex-1"
                />
                <Button type="button" variant="outline" onClick={handleApplyCoupon}>
                  적용
                </Button>
              </div>
            )}
            {couponMessage && (
              <p className={cn("text-xs", appliedCoupon ? "text-primary" : "text-destructive")}>{couponMessage}</p>
            )}
          </CardContent>
        </Card>

        <PaymentReceiptBreakdown tourTitle={tour.title} invoice={invoice} participantCount={participantCount} />

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">결제 수단</h3>
          <TossPaymentWidget
            ref={tossRef}
            amount={invoice.totalDue}
            customerKey={currentDiverId || "guest"}
          />
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-semibold text-foreground">주요 정책 및 위반 규정</h3>
          <PolicyDisclosure />
        </div>

        <CancellationRefundPolicyCard agreed={agreedToPolicy} onAgreedChange={setAgreedToPolicy} />

        <label className="flex items-start gap-2.5 rounded-xl border-2 border-primary/40 bg-card p-4 text-sm">
          <Checkbox
            checked={contactConsent}
            onCheckedChange={(checked) => setContactConsent(checked === true)}
            className="mt-0.5"
          />
          <span className="break-keep text-foreground">
            <span className="font-semibold text-destructive">[필수]</span> 예약하신 투어의 일정·장소
            변경 등 안내가 필요한 경우, 담당 강사 또는 센터가 입력하신 연락처로 개별 연락하는 것에
            동의합니다.
          </span>
        </label>
      </div>

        {/* 데스크톱·태블릿(md 이상) 전용 — 결제 요약 + 결제 버튼을 sticky 사이드카드로 */}
        <aside className="hidden md:block md:sticky md:top-20">
          <Card>
            <CardContent className="space-y-4 p-4">
              <div className="flex items-center justify-between">
                <span className="text-sm text-muted-foreground">총 결제 금액</span>
                <span className="text-lg font-bold text-foreground">{formatKRW(invoice.totalDue)}</span>
              </div>
              {payButton}
            </CardContent>
          </Card>
        </aside>
        <BusinessFooter />
      </main>

      {/* 모바일/앱(md 미만) 전용 — 하단 고정 결제 바 */}
      <div
        className="fixed inset-x-0 bottom-0 z-40 mx-auto w-full max-w-md border-t border-border bg-card/95 px-4 pt-3 backdrop-blur md:hidden"
        style={{ paddingBottom: "calc(0.75rem + env(safe-area-inset-bottom))" }}
      >
        {payButton}
      </div>
    </div>
  );
};

export default Checkout;
