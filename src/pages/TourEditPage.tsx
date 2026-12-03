import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { AppHeader } from "@/components/layout/AppHeader";
import { BottomNav } from "@/components/layout/BottomNav";
import { TourEditForm } from "@/components/instructor/TourEditForm";
import { TourCancelByInstructorCard } from "@/components/instructor/TourCancelByInstructorCard";
import { FlightEditor } from "@/components/tour/FlightEditor";
import { useAppData } from "@/contexts/AppDataContext";
import { useRole } from "@/contexts/RoleContext";

/** 강사가 "내 투어 목록"에서 [수정]을 눌러 들어오는, 이미 등록한 투어의 세부 정보 수정 화면. */
const TourEditPage = () => {
  const { tourId } = useParams();
  const { getTourById, toursLoading } = useAppData();
  const { currentInstructorId } = useRole();

  const tour = tourId ? getTourById(tourId) : undefined;

  // 본인이 등록한 투어가 아니면 수정 화면에 들어올 수 없게 막는다.
  if (tour && tour.instructorId !== currentInstructorId) {
    return <Navigate to="/instructor" replace />;
  }

  return (
    <div className="min-h-full bg-gradient-surface pb-24">
      <AppHeader title="투어 수정" />
      <main className="mx-auto w-full max-w-3xl space-y-4 px-4 py-6">
        <Link to="/instructor" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
          <ArrowLeft className="h-4 w-4" />
          강사 콘솔로
        </Link>
        {toursLoading && !tour && (
          <p className="py-10 text-center text-sm text-muted-foreground">불러오는 중...</p>
        )}
        {!toursLoading && !tour && (
          <p className="py-10 text-center text-sm text-muted-foreground">투어 정보를 찾을 수 없습니다.</p>
        )}
        {tour && <TourEditForm tour={tour} />}
        {tour && (
          <section id="flights" className="scroll-mt-20 space-y-3 rounded-xl border border-border bg-card p-4">
            <div>
              <h2 className="text-base font-bold">내가 타는 항공편</h2>
              <p className="text-xs text-muted-foreground">적어 두면 참가자가 같은 편을 쉽게 찾고, 도착 시각으로 공항 픽업 시간이 자동으로 나와요. 바꾸면 예약한 분들께 알림이 가요.</p>
            </div>
            <FlightEditor tourId={tour.id} tourStartDate={tour.startDate} />
          </section>
        )}
        {tour && <TourCancelByInstructorCard tour={tour} />}
      </main>
      <BottomNav />
    </div>
  );
};

export default TourEditPage;
