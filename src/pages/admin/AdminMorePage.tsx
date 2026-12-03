import { Link } from "react-router-dom";
import {
  BellRing,
  CalendarRange,
  Plane,
  BarChart3,
  Ban,
  BookOpen,
  Bell,
  ClipboardCheck,
  Briefcase,
  Building2,
  CalendarCheck,
  ChevronRight,
  Compass,
  Flag,
  Megaphone,
  MessageCircle,
  Settings,
  Ticket,
  Wallet,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { AccountActions } from "@/components/mypage/AccountActions";

// 하단 바로가기(홈/강사관리/회원관리/회계관리)에 들어가지 못한 나머지 관리 메뉴를 여기 모아둔다.
// 회계관리(/admin/accounting)는 핵심 메뉴로 승격되어 여기서는 빠지고, 대신 개별 건별
// 승인/보류를 처리하는 정산 관리(/admin/payouts)가 여기로 이동했다.
const MORE_ITEMS = [
  { to: "/admin/tours", label: "투어 관리", icon: Compass },
  { to: "/admin/bookings", label: "예약 관리", icon: CalendarCheck },
  { to: "/admin/payouts", label: "정산 관리", icon: Wallet },
  { to: "/admin/cancellation-claims", label: "투어 취소 증빙 검토", icon: Ban },
  { to: "/admin/centers", label: "센터 관리", icon: Building2 },
  { to: "/admin/support", label: "문의 관리", icon: MessageCircle },
  { to: "/admin/business-inquiries", label: "기업/단체 문의", icon: Briefcase },
  { to: "/admin/reports", label: "신고 관리", icon: Flag },
  { to: "/admin/notifications", label: "알림 관리", icon: Bell },
  { to: "/admin/notices", label: "공지 관리", icon: Megaphone },
  { to: "/admin/coupons", label: "쿠폰 관리", icon: Ticket },
  { to: "/admin/waitlist", label: "자리 알림 대기", icon: BellRing },
  { to: "/admin/season", label: "시즌 캘린더", icon: CalendarRange },
  { to: "/admin/flights", label: "강사 항공편", icon: Plane },
  { to: "/admin/analytics", label: "통계 분석", icon: BarChart3 },
  { to: "/admin/settings", label: "시스템 설정", icon: Settings },
  { to: "/admin/manual", label: "운영 매뉴얼", icon: BookOpen },
  { to: "/admin/qa-checklist", label: "QA 체크리스트", icon: ClipboardCheck },
];

const AdminMorePage = () => {
  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="divide-y divide-border p-0">
          {MORE_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                className="flex items-center gap-3 px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-secondary/40"
              >
                <Icon className="h-4 w-4 text-primary" />
                <span className="flex-1">{item.label}</span>
                <ChevronRight className="h-4 w-4 text-muted-foreground" />
              </Link>
            );
          })}
        </CardContent>
      </Card>

      <AccountActions />
    </div>
  );
};

export default AdminMorePage;
