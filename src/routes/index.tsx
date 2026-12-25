import { createBrowserRouter, Navigate } from "react-router-dom";
import { lazy, Suspense } from "react";
import AppLayout from "../components/layout/AppLayout";
import { ProtectedRoute, PermissionGuardRoute } from "./ProtectedRoute";
import { PublicRoute } from "./PublicRoute";
import { ComingSoonPage } from "./ComingSoonPage";
import PageLoader from "./PageLoader";
import RouteErrorElement from "./RouteErrorElement";

const Login = lazy(() => import("../features/auth/routes/Login"));
const ForgotPassword = lazy(() => import("../features/auth/routes/ForgotPassword"));
const Dashboard = lazy(() => import("../features/dashboard/routes/Dashboard"));
const UsersPage = lazy(() => import("../features/users/routes/UsersPage"));
const UserDetailPage = lazy(() => import("../features/users/routes/UserDetailPage"));
const StaffsPage = lazy(() => import("../features/staffs/routes/StaffsPage"));
const StaffDetailPage = lazy(() => import("../features/staffs/routes/StaffDetailPage"));
const HandleReportsPage = lazy(() => import("../features/reports/routes/HandleReportsPage"));
const BugReportsPage = lazy(() => import("../features/reports/routes/BugReportsPage"));
// const PaymentReportsPage = lazy(() => import("../features/reports/routes/PaymentReportsPage"));
const PaymentIssuesPage = lazy(() => import("../features/reports/routes/PaymentIssuesPage"));
const PaymentsPage = lazy(() => import("../features/payments/routes/PaymentsPage"));
// const RefundsPage = lazy(() => import("../features/refunds/routes/RefundsPage"));
const LiveChatPage = lazy(() => import("../features/chat/routes/LiveChatPage"));
const NewsPage = lazy(() => import("../features/news/routes/NewsPage"));
const TrendReviewPage = lazy(() => import("../features/news/routes/TrendReviewPage"));
const CalendarPage = lazy(() => import("../features/calendar/routes/CalendarPage"));
const RoomPage = lazy(() => import("../features/room/routes/RoomPage"));
const ClassesPage = lazy(() => import("../features/classes/routes/ClassesPage"));
const PostCreatePage = lazy(() => import("../features/news/routes/PostCreatePage"));
const PostDetailPage = lazy(() => import("../features/news/routes/PostDetailPage"));
const InstructorApplicationsPage = lazy(() => import("../features/instructor-applications/routes/InstructorApplicationsPage"));
const InstructorApplicationDetailPage = lazy(() => import("../features/instructor-applications/routes/InstructorApplicationDetailPage"));
const LanguageRequestsPage = lazy(() => import("../features/language-requests/routes/LanguageRequestsPage"));
const LanguageRequestDetailPage = lazy(() => import("../features/language-requests/routes/LanguageRequestDetailPage"));
const ReelsPage = lazy(() => import("../features/reels/routes/ReelsPage"));
const AnalyticsPage = lazy(() => import("../features/analytics/routes/AnalyticsPage"));
const PlansPage = lazy(() => import("../features/plans/PlansPage"));
const PlanDetailsPage = lazy(() => import("../features/plans/routes/PlanDetailsPage"));
const VoucherPage = lazy(() => import("../features/voucher/routes/VoucherPage"));
const VoucherCreatePage = lazy(() => import("../features/voucher/routes/VoucherCreatePage"));
const VoucherDetailPage = lazy(() => import("../features/voucher/routes/VoucherDetailPage"));
const PointRewardsPage = lazy(() => import("../features/point-rewards/routes/PointRewardsPage"));
const BroadcastMailPage = lazy(() => import("../features/broadcast/routes/BroadcastMailPage"));
const BugReportDetailPage = lazy(() => import("../features/reports/routes/BugReportDetailPage"));
const ScriptsPage = lazy(() => import("../features/scripts/routes/ScriptsPage"));
const ScriptFormPage = lazy(() => import("../features/scripts/routes/ScriptFormPage"));
const TeacherReportsPage = lazy(() => import("../features/teacher-reports/routes/TeacherReportsPage"));
const ContentModerationPage = lazy(() => import("../features/content-moderation/routes/ContentModerationPage"));
const CommissionFeesPage = lazy(() => import("../features/commission-fees/routes/CommissionFeesPage"));
const TeacherTrustPage = lazy(() => import("../features/teacher-trust/routes/TeacherTrustPage"));

const wrap = (Component: React.ComponentType) => (
  <Suspense fallback={<PageLoader />}>
    <Component />
  </Suspense>
);

const guard = (Component: React.ComponentType, perm: string) => (
  <PermissionGuardRoute permission={perm}>
    {wrap(Component)}
  </PermissionGuardRoute>
);

const secondaryRoutes = [
  { path: "settings", title: "Settings - Coming Soon" },
] as const;

export const router = createBrowserRouter([
  {
    element: <PublicRoute />,
    errorElement: <RouteErrorElement />,
    children: [
      { path: "/login", element: wrap(Login) },
      { path: "/forgot-password", element: wrap(ForgotPassword) },
    ],
  },
  {
    path: "/",
    element: <ProtectedRoute />,
    errorElement: <RouteErrorElement />,
    children: [
      {
        path: "/",
        element: <AppLayout />,
        errorElement: <RouteErrorElement />,
        children: [
          { index: true, element: wrap(Dashboard) },
          { path: "users", element: guard(UsersPage, "users") },
          { path: "users/:id", element: guard(UserDetailPage, "users") },
          { path: "staffs", element: guard(StaffsPage, "staffs") },
          { path: "staffs/:id", element: guard(StaffDetailPage, "staffs") },
          { path: "reports", element: guard(HandleReportsPage, "letter_reports") },
          { path: "teacher-reports", element: guard(TeacherReportsPage, "users") },
          { path: "bug-reports", element: guard(BugReportsPage, "bug_reports") },
          { path: "bug-reports/:id", element: guard(BugReportDetailPage, "bug_reports") },
          { path: "content-moderation", element: guard(ContentModerationPage, "content_moderation") },
          // { path: "payments", element: guard(PaymentReportsPage, "payment_reports") },
          { path: "payments", element: guard(PaymentsPage, "payment_reports") },
          { path: "payment-reports", element: guard(PaymentIssuesPage, "payment_reports") },
          { path: "finance/commission-fees", element: guard(CommissionFeesPage, "payment_reports") },
          // { path: "refunds", element: guard(RefundsPage, "payment_reports") },
          { path: "live-chat", element: wrap(LiveChatPage) },
          { path: "news", element: guard(NewsPage, "news") },
          { path: "news/pending-review", element: guard(TrendReviewPage, "news") },
          { path: "calendar", element: guard(CalendarPage, "calendar") },
          { path: "room", element: guard(RoomPage, "room") },
          { path: "classes", element: guard(ClassesPage, "classes") },
          { path: "analytics", element: guard(AnalyticsPage, "reports") },
          { path: "plans", element: guard(PlansPage, "plans") },
          { path: "plans/create", element: guard(PlanDetailsPage, "plans") },
          { path: "plans/:id", element: guard(PlanDetailsPage, "plans") },
          { path: "vouchers", element: guard(VoucherPage, "vouchers") },
          { path: "vouchers/create", element: guard(VoucherCreatePage, "vouchers") },
          { path: "voucher/create", element: guard(VoucherCreatePage, "vouchers") },
          { path: "vouchers/:id/edit", element: guard(VoucherCreatePage, "vouchers") },
          { path: "voucher/:id/edit", element: guard(VoucherCreatePage, "vouchers") },
          { path: "vouchers/:id", element: guard(VoucherDetailPage, "vouchers") },
          { path: "voucher/:id", element: guard(VoucherDetailPage, "vouchers") },
          { path: "point-rewards", element: guard(PointRewardsPage, "vouchers") },
          { path: "news/create", element: guard(PostCreatePage, "news") },
          { path: "news/:slug", element: guard(PostDetailPage, "news") },
          { path: "instructor-applications", element: guard(InstructorApplicationsPage, "instructor_applications") },
          { path: "instructor-applications/:id", element: guard(InstructorApplicationDetailPage, "instructor_applications") },
          { path: "teacher-trust", element: guard(TeacherTrustPage, "teacher_trust") },
          { path: "language-requests", element: guard(LanguageRequestsPage, "language_requests") },
          { path: "language-requests/:id", element: guard(LanguageRequestDetailPage, "language_requests") },
          { path: "reels", element: guard(ReelsPage, "reels") },
          { path: "broadcast-mail", element: guard(BroadcastMailPage, "broadcast_mail") },
          { path: "scripts", element: guard(ScriptsPage, "scripts") },
          { path: "scripts/create", element: guard(ScriptFormPage, "scripts") },
          { path: "scripts/:id", element: guard(ScriptFormPage, "scripts") },
          ...secondaryRoutes.map((route) => ({
            path: route.path,
            element: <ComingSoonPage title={route.title} />,
          })),
        ],
      },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);
