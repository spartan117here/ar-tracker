import { createBrowserRouter, Navigate } from "react-router-dom";
import { useAuth } from "@/app/providers/AuthProvider";
import { AppLayout } from "@/components/layout/AppLayout";
import { LoadingState } from "@/components/ui/Primitives";
import { LoginPage } from "@/features/auth/LoginPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { ARRequestsPage } from "@/features/ar-requests/ARRequestsPage";
import { ARDetailPage } from "@/features/ar-requests/ARDetailPage";
import { PendingTrackerPage } from "@/features/pending-tracker/PendingTrackerPage";
import { RecipientAnalyticsPage } from "@/features/recipient-analytics/RecipientAnalyticsPage";
import { BranchAnalyticsPage } from "@/features/branches/BranchAnalyticsPage";
import { RevisionHistoryPage } from "@/features/revisions/RevisionHistoryPage";
import { SyncStatusPage } from "@/features/synchronization/SyncStatusPage";
import { SettingsPage } from "@/features/settings/SettingsPage";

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
      { index: true, element: <DashboardPage /> },
      { path: "ar-requests", element: <ARRequestsPage /> },
      { path: "ar-requests/:id", element: <ARDetailPage /> },
      { path: "pending", element: <PendingTrackerPage /> },
      { path: "recipients", element: <RecipientAnalyticsPage /> },
      { path: "branches", element: <BranchAnalyticsPage /> },
      { path: "revisions", element: <RevisionHistoryPage /> },
      { path: "sync", element: <SyncStatusPage /> },
      { path: "settings", element: <SettingsPage /> },
      { path: "*", element: <Navigate to="/" replace /> },
    ],
  },
]);
