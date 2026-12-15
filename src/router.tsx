import { Navigate } from "react-router-dom";
import Home from "./pages/Home";
import NotFound from "./pages/NotFound";
import Auth from "./pages/Auth";
import ResetPassword from "./pages/ResetPassword";
import CompleteProfile from "./pages/CompleteProfile";
import NaverCallback from "./pages/NaverCallback";
import Search from "./pages/Search";
import TourDetail from "./pages/TourDetail";
import Checkout from "./pages/Checkout";
import PaymentSuccess from "./pages/PaymentSuccess";
import PaymentFail from "./pages/PaymentFail";
import MyBookings from "./pages/MyBookings";
import Favorites from "./pages/Favorites";
import ChatList from "./pages/ChatList";
import ChatRoom from "./pages/ChatRoom";
import MyPage from "./pages/MyPage";
import InstructorConsole from "./pages/InstructorConsole";
import TourEditPage from "./pages/TourEditPage";
import InstructorPublicProfile from "./pages/InstructorPublicProfile";
import SupportChat from "./pages/SupportChat";
import BusinessInquiryPage from "./pages/BusinessInquiryPage";
import InstructorApplication from "./pages/InstructorApplication";
import TermsPage from "./pages/TermsPage";
import GuidePage from "./pages/GuidePage";
import ActivityHubPage from "./pages/ActivityHubPage";
import PrivacyPage from "./pages/PrivacyPage";
import DiveComputerPrivacyPage from "./pages/DiveComputerPrivacyPage";
import ThatLightPrivacyPage from "./pages/ThatLightPrivacyPage";
import ThatLightTermsPage from "./pages/ThatLightTermsPage";
import RefundPolicyPage from "./pages/RefundPolicyPage";
import InstructorArbitrationRoom from "./pages/InstructorArbitrationRoom";
import AdminArbitrationRoom from "./pages/AdminArbitrationRoom";
import InstructorAdminNotePage from "./pages/InstructorAdminNotePage";
import AdminInstructorNotePage from "./pages/admin/AdminInstructorNotePage";
import { AdminLayout } from "./components/admin/layout/AdminLayout";
import AdminHomePage from "./pages/admin/AdminHomePage";
import AdminDashboardPage from "./pages/admin/AdminDashboardPage";
import AdminToursPage from "./pages/admin/AdminToursPage";
import AdminBookingsPage from "./pages/admin/AdminBookingsPage";
import AdminPayoutsPage from "./pages/admin/AdminPayoutsPage";
import AdminAccountingPage from "./pages/admin/AdminAccountingPage";
import AdminInstructorsPage from "./pages/admin/AdminInstructorsPage";
import AdminCentersPage from "./pages/admin/AdminCentersPage";
import AdminUsersPage from "./pages/admin/AdminUsersPage";
import AdminUserDetailPage from "./pages/admin/AdminUserDetailPage";
import AdminSupportPage from "./pages/admin/AdminSupportPage";
import AdminReportsPage from "./pages/admin/AdminReportsPage";
import AdminNotificationsPage from "./pages/admin/AdminNotificationsPage";
import AdminActivityPage from "./pages/admin/AdminActivityPage";
import AdminNoticesPage from "./pages/admin/AdminNoticesPage";
import AdminCouponsPage from "./pages/admin/AdminCouponsPage";
import AdminAnalyticsPage from "./pages/admin/AdminAnalyticsPage";
import AdminSettingsPage from "./pages/admin/AdminSettingsPage";
import AdminManualPage from "./pages/admin/AdminManualPage";
import AdminMorePage from "./pages/admin/AdminMorePage";
import AdminQaChecklistPage from "./pages/admin/AdminQaChecklistPage";
import AdminTourCancellationClaimsPage from "./pages/admin/AdminTourCancellationClaimsPage";
import AdminBusinessInquiriesPage from "./pages/admin/AdminBusinessInquiriesPage";
import AdminWaitlistPage from "./pages/admin/AdminWaitlistPage";
import AdminSeasonPage from "./pages/admin/AdminSeasonPage";
import AdminFlightsPage from "./pages/admin/AdminFlightsPage";
import MyWaitlist from "./pages/MyWaitlist";
import WaitlistClaim from "./pages/WaitlistClaim";
import { WhenToDive, WhenToDiveDestination, WhenToDiveMonth } from "./pages/WhenToDive";
// 다이빙 포인트 가이드는 빌드 시 정적 HTML로도 미리 그려 둔다 — lazy로 두면 JS가 뜨는 순간
// 그 정적 내용이 "불러오는 중..."으로 잠깐 바뀌므로 즉시 로드한다(데이터는 홈과 공유라 가볍다).
import DiveGuideIndex from "./pages/DiveGuideIndex";
import DivePointPage from "./pages/DivePointPage";
import { RequireRole } from "./components/auth/RequireRole";
import { RootLayout } from "./components/layout/RootLayout";
import { CHAT_ENABLED } from "@/lib/features";

export const routers = [
  {
    path: "/",
    element: <RootLayout />,
    children: [
      { index: true, name: "home", element: <Home /> },
      { path: "auth", name: "auth", element: <Auth /> },
      { path: "reset-password", name: "reset-password", element: <ResetPassword /> },
      { path: "complete-profile", name: "complete-profile", element: <CompleteProfile /> },
      { path: "naver-callback", name: "naver-callback", element: <NaverCallback /> },
      { path: "search", name: "search", element: <Search /> },
      { path: "dive", name: "dive-guide", element: <DiveGuideIndex /> },
      { path: "freediving", name: "hub-freediving", element: <ActivityHubPage hubId="freediving" /> },
      { path: "scuba", name: "hub-scuba", element: <ActivityHubPage hubId="scuba" /> },
      { path: "dive/:id", name: "dive-point", element: <DivePointPage /> },
      { path: "tour/:tourId", name: "tour-detail", element: <TourDetail /> },
      { path: "when-to-dive", name: "when-to-dive", element: <WhenToDive /> },
      { path: "when-to-dive/month/:month", name: "when-to-dive-month", element: <WhenToDiveMonth /> },
      { path: "when-to-dive/:country/:slug", name: "when-to-dive-destination", element: <WhenToDiveDestination /> },
      { path: "checkout/:tourId", name: "checkout", element: <Checkout /> },
      { path: "payment/success", name: "payment-success", element: <PaymentSuccess /> },
      { path: "payment/fail", name: "payment-fail", element: <PaymentFail /> },
      { path: "favorites", name: "favorites", element: <Favorites /> },
      {
        // 로그인(다이버/강사/관리자 무관, 게스트만 차단)이 필요한 개인화 페이지들을 한 번에 가드.
        element: <RequireRole allow={["public", "instructor", "admin"]} />,
        children: [
          { path: "my-bookings", name: "my-bookings", element: <MyBookings /> },
          { path: "me/waitlist", name: "my-waitlist", element: <MyWaitlist /> },
          { path: "waitlist/:id/claim", name: "waitlist-claim", element: <WaitlistClaim /> },
          { path: "chat", name: "chat", element: CHAT_ENABLED ? <ChatList /> : <Navigate to="/my-bookings" replace /> },
          { path: "chat/:tourId", name: "chat-tour", element: <ChatRoom /> },
          { path: "mypage", name: "mypage", element: <MyPage /> },
          { path: "support", name: "support-chat", element: <SupportChat /> },
          { path: "business-inquiry", name: "business-inquiry", element: <BusinessInquiryPage /> },
        ],
      },
      {
        element: <RequireRole allow={["public"]} />,
        children: [{ path: "instructor-application", name: "instructor-application", element: <InstructorApplication /> }],
      },
      {
        path: "instructor/:id/profile",
        name: "instructor-public-profile",
        element: <InstructorPublicProfile />,
      },
      {
        path: "instructor",
        element: <RequireRole allow={["instructor"]} />,
        children: [
          { index: true, name: "instructor-console", element: <InstructorConsole /> },
          { path: "tours/:tourId/edit", name: "instructor-tour-edit", element: <TourEditPage /> },
          { path: "arbitration", name: "instructor-arbitration", element: CHAT_ENABLED ? <InstructorArbitrationRoom /> : <Navigate to="/instructor" replace /> },
          { path: "notes", name: "instructor-admin-notes", element: <InstructorAdminNotePage /> },
        ],
      },
      {
        path: "admin",
        name: "admin",
        element: <RequireRole allow={["admin"]} />,
        children: [
          {
            element: <AdminLayout />,
            children: [
              { path: "home", name: "admin-home", element: <AdminHomePage /> },
              { index: true, name: "admin-dashboard", element: <AdminDashboardPage /> },
              { path: "tours", name: "admin-tours", element: <AdminToursPage /> },
              { path: "bookings", name: "admin-bookings", element: <AdminBookingsPage /> },
              { path: "payouts", name: "admin-payouts", element: <AdminPayoutsPage /> },
              { path: "accounting", name: "admin-accounting", element: <AdminAccountingPage /> },
              { path: "instructors", name: "admin-instructors", element: <AdminInstructorsPage /> },
              { path: "centers", name: "admin-centers", element: <AdminCentersPage /> },
              { path: "users", name: "admin-users", element: <AdminUsersPage /> },
              { path: "users/:id", name: "admin-user-detail", element: <AdminUserDetailPage /> },
              { path: "support", name: "admin-support", element: <AdminSupportPage /> },
              { path: "business-inquiries", name: "admin-business-inquiries", element: <AdminBusinessInquiriesPage /> },
              { path: "reports", name: "admin-reports", element: <AdminReportsPage /> },
              { path: "notifications", name: "admin-notifications", element: <AdminNotificationsPage /> },
              { path: "activity", name: "admin-activity", element: <AdminActivityPage /> },
              { path: "notices", name: "admin-notices", element: <AdminNoticesPage /> },
              { path: "coupons", name: "admin-coupons", element: <AdminCouponsPage /> },
              { path: "waitlist", name: "admin-waitlist", element: <AdminWaitlistPage /> },
              { path: "season", name: "admin-season", element: <AdminSeasonPage /> },
              { path: "flights", name: "admin-flights", element: <AdminFlightsPage /> },
              { path: "analytics", name: "admin-analytics", element: <AdminAnalyticsPage /> },
              { path: "settings", name: "admin-settings", element: <AdminSettingsPage /> },
              { path: "manual", name: "admin-manual", element: <AdminManualPage /> },
              { path: "more", name: "admin-more", element: <AdminMorePage /> },
              { path: "qa-checklist", name: "admin-qa-checklist", element: <AdminQaChecklistPage /> },
              {
                path: "cancellation-claims",
                name: "admin-cancellation-claims",
                element: <AdminTourCancellationClaimsPage />,
              },
            ],
          },
          { path: "arbitration/:instructorId", name: "admin-arbitration", element: <AdminArbitrationRoom /> },
          { path: "instructors/:instructorId/notes", name: "admin-instructor-notes", element: <AdminInstructorNotePage /> },
        ],
      },
      { path: "terms", name: "terms", element: <TermsPage /> },
      { path: "guide", name: "guide", element: <GuidePage /> },
      { path: "guide/:id", name: "guide-article", element: <GuidePage /> },
      { path: "privacy", name: "privacy", element: <PrivacyPage /> },
      { path: "divecomputer-privacy", name: "divecomputer-privacy", element: <DiveComputerPrivacyPage /> },
      { path: "thatlight-privacy", name: "thatlight-privacy", element: <ThatLightPrivacyPage /> },
      { path: "thatlight-terms", name: "thatlight-terms", element: <ThatLightTermsPage /> },
      { path: "refund-policy", name: "refund-policy", element: <RefundPolicyPage /> },
      /* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */
      { path: "*", name: "404", element: <NotFound /> },
    ],
  },
];

declare global {
  interface Window {
    __routers__: typeof routers;
  }
}

window.__routers__ = routers;
