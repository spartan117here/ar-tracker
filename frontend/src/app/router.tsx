import { lazy, Suspense, type ReactNode } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { useAuth } from "@/app/providers/AuthProvider";
import { AppLayout } from "@/components/layout/AppLayout";
import { LoadingState } from "@/components/ui/Primitives";
import { LoginPage } from "@/features/auth/LoginPage";

// Lazy-loaded route chunks for fast mobile network performance
const DashboardPage = lazy(() =>
  import("@/features/dashboard/DashboardPage").then((m) => ({ default: m.DashboardPage }))
);
const ARRequestsPage = lazy(() =>
  import("@/features/ar-requests/ARRequestsPage").then((m) => ({ default: m.ARRequestsPage }))
);
const ARDetailPage = lazy(() =>
  import("@/features/ar-requests/ARDetailPage").then((m) => ({ default: m.ARDetailPage }))
);
const PendingTrackerPage = lazy(() =>
  import("@/features/pending-tracker/PendingTrackerPage").then((m) => ({ default: m.PendingTrackerPage }))
);
const RecipientAnalyticsPage = lazy(() =>
  import("@/features/recipient-analytics/RecipientAnalyticsPage").then((m) => ({ default: m.RecipientAnalyticsPage }))
);
const BranchAnalyticsPage = lazy(() =>
  import("@/features/branches/BranchAnalyticsPage").then((m) => ({ default: m.BranchAnalyticsPage }))
);
const RevisionHistoryPage = lazy(() =>
  import("@/features/revisions/RevisionHistoryPage").then((m) => ({ default: m.RevisionHistoryPage }))
);
const SyncStatusPage = lazy(() =>
  import("@/features/synchronization/SyncStatusPage").then((m) => ({ default: m.SyncStatusPage }))
);
const SettingsPage = lazy(() =>
  import("@/features/settings/SettingsPage").then((m) => ({ default: m.SettingsPage }))
);

function LazyRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<LoadingState label="Loading view..." />}>{children}</Suspense>;
}

function ProtectedShell() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-navy-900">
        <LoadingState label="Verifying session..." />
      </div>
    );
  }
  if (!isAuthenticated) {
    return <LoginPage />;
  }
  return <AppLayout />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <ProtectedShell />,
    children: [
      { index: true, element: <LazyRoute><DashboardPage /></LazyRoute> },
      { path: "ar-requests", element: <LazyRoute><ARRequestsPage /></LazyRoute> },
      { path: "ar-requests/:id", element: <LazyRoute><ARDetailPage /></LazyRoute> },
      { path: "pending", element: <LazyRoute><PendingTrackerPage /></LazyRoute> },
      { path: "recipients", element: <LazyRoute><RecipientAnalyticsPage /></LazyRoute> },
      { path: "branches", element: <LazyRoute><BranchAnalyticsPage /></LazyRoute> },
      { path: "revisions", element: <LazyRoute><RevisionHistoryPage /></LazyRoute> },
      { path: "sync", element: <LazyRoute><SyncStatusPage /></LazyRoute> },
      { path: "settings", element: <LazyRoute><SettingsPage /></LazyRoute> },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
