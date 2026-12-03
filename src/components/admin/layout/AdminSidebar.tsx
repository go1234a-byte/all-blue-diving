import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Calculator,
  Compass,
  CalendarCheck,
  Wallet,
  Users,
  Building2,
  UserRound,
  MessageCircle,
  Flag,
  Bell,
  Megaphone,
  Ticket,
  BarChart3,
  Settings,
  BookOpen,
  ClipboardCheck,
  Briefcase,
  LogOut,
  BellRing,
  CalendarRange,
  Plane,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Logo } from "@/components/brand/Logo";
import { supabase } from "@/integrations/supabase/client";

const MENU_ITEMS = [
  { to: "/admin", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/admin/tours", label: "투어 관리", icon: Compass, end: false },
  { to: "/admin/bookings", label: "예약 관리", icon: CalendarCheck, end: false },
  { to: "/admin/payouts", label: "정산 관리", icon: Wallet, end: false },
  { to: "/admin/accounting", label: "회계 센터", icon: Calculator, end: false },
  { to: "/admin/instructors", label: "강사 관리", icon: Users, end: false },
  { to: "/admin/centers", label: "센터 관리", icon: Building2, end: false },
  { to: "/admin/users", label: "회원 관리", icon: UserRound, end: false },
  { to: "/admin/support", label: "문의 관리", icon: MessageCircle, end: false },
  { to: "/admin/business-inquiries", label: "기업/단체 문의", icon: Briefcase, end: false },
  { to: "/admin/reports", label: "신고 관리", icon: Flag, end: false },
  { to: "/admin/notifications", label: "알림 관리", icon: Bell, end: false },
  { to: "/admin/notices", label: "공지 관리", icon: Megaphone, end: false },
  { to: "/admin/coupons", label: "쿠폰 관리", icon: Ticket, end: false },
  { to: "/admin/waitlist", label: "자리 알림 대기", icon: BellRing, end: false },
  { to: "/admin/season", label: "시즌 캘린더", icon: CalendarRange, end: false },
  { to: "/admin/flights", label: "강사 항공편", icon: Plane, end: false },
  { to: "/admin/analytics", label: "통계 분석", icon: BarChart3, end: false },
  { to: "/admin/settings", label: "시스템 설정", icon: Settings, end: false },
  { to: "/admin/manual", label: "운영 매뉴얼", icon: BookOpen, end: false },
  { to: "/admin/qa-checklist", label: "QA 체크리스트", icon: ClipboardCheck, end: false },
];

export function AdminSidebar() {
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate("/", { replace: true });
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 py-4">
        {/* 로고 클릭 시 공개 홈(리디자인 Landing)으로 나간다 */}
        <NavLink to="/" aria-label="ALL BLUE 홈으로">
          <Logo size="sm" />
        </NavLink>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              {MENU_ITEMS.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.to}>
                    <SidebarMenuButton asChild tooltip={item.label}>
                      <NavLink
                        to={item.to}
                        end={item.end}
                        className={({ isActive }) =>
                          isActive ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : ""
                        }
                      >
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={handleSignOut}>
              <LogOut />
              <span>로그아웃</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}
