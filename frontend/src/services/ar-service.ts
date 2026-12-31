import { apiClient } from "@/lib/api-client";
import type {
  ActivityHistoryItem,
  ARRequestDetail,
  ARRequestListResponse,
  BranchAnalyticsItem,
  BranchRequestorMapping,
  BranchSummary,
  DashboardOverviewResponse,
  DeadLetterItem,
  HealthResponse,
  PendingListResponse,
  PendingRecipientSummary,
  RecipientAnalyticsItem,
  RevisionHistoryItem,
  SyncLogItem,
  SyncStatusResponse,
  TokenResponse,
  UserProfile,
} from "@/types/api";

export const arService = {
  async health(): Promise<HealthResponse> {
    const { data } = await apiClient.get<HealthResponse>("/health");
    return data;
  },

  async login(username: string, password: string): Promise<TokenResponse> {
    const { data } = await apiClient.post<TokenResponse>("/auth/login", { username, password });
    return data;
  },

  async changePassword(current_password: string, new_password: string): Promise<{ status: string; message: string }> {
    const { data } = await apiClient.post<{ status: string; message: string }>("/auth/change-password", {
      current_password,
      new_password,
    });
    return data;
  },

  async me(): Promise<UserProfile> {
    const { data } = await apiClient.get<UserProfile>("/auth/me");
    return data;
  },

  async updateProfile(payload: { full_name: string; email: string }): Promise<UserProfile> {
    const { data } = await apiClient.patch<UserProfile>("/auth/me", payload);
    return data;
  },

  async getOverview(params?: { date_from?: string; date_to?: string }): Promise<DashboardOverviewResponse> {
    const { data } = await apiClient.get<DashboardOverviewResponse>("/dashboard/overview", { params });
    return data;
  },

  async listRequests(params: Record<string, string | number | undefined>): Promise<ARRequestListResponse> {
    const { data } = await apiClient.get<ARRequestListResponse>("/ar-requests", { params });
    return data;
  },

  async getRequestDetail(id: string): Promise<ARRequestDetail> {
    const { data } = await apiClient.get<ARRequestDetail>(`/ar-requests/${id}`);
    return data;
  },

  async getRequestHistory(id: string): Promise<ActivityHistoryItem[]> {
    const { data } = await apiClient.get<ActivityHistoryItem[]>(`/ar-requests/${id}/history`);
    return data;
  },

  async getRequestRevisions(id: string): Promise<RevisionHistoryItem[]> {
    const { data } = await apiClient.get<RevisionHistoryItem[]>(`/ar-requests/${id}/revisions`);
    return data;
  },

  async listPending(params: Record<string, string | number | undefined>): Promise<PendingListResponse> {
    const { data } = await apiClient.get<PendingListResponse>("/pending", { params });
    return data;
  },

  async listPendingByRecipient(params?: { branch_id?: string; date_from?: string; date_to?: string }): Promise<PendingRecipientSummary[]> {
    const { data } = await apiClient.get<PendingRecipientSummary[]>("/pending/recipients", { params });
    return data;
  },

  async getRecipientAnalytics(longPendingDays = 7): Promise<RecipientAnalyticsItem[]> {
    const { data } = await apiClient.get<RecipientAnalyticsItem[]>("/recipients/analytics", {
      params: { long_pending_threshold_days: longPendingDays },
    });
    return data;
  },

  async listBranches(): Promise<BranchSummary[]> {
    const { data } = await apiClient.get<BranchSummary[]>("/branches");
    return data;
  },

  async getBranchAnalytics(): Promise<BranchAnalyticsItem[]> {
    const { data } = await apiClient.get<BranchAnalyticsItem[]>("/branches/analytics");
    return data;
  },

  async getSyncStatus(): Promise<SyncStatusResponse> {
    const { data } = await apiClient.get<SyncStatusResponse>("/sync/status");
    return data;
  },

  async listSyncLogs(limit = 50): Promise<SyncLogItem[]> {
    const { data } = await apiClient.get<SyncLogItem[]>("/sync/logs", { params: { limit } });
    return data;
  },

  async triggerReconcile(dryRun = false): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post("/sync/reconcile", null, { params: { dry_run: dryRun } });
    return data;
  },

  async retryFailed(): Promise<Record<string, unknown>> {
    const { data } = await apiClient.post("/sync/retry-failed");
    return data;
  },

  async listDeadLetters(limit = 50): Promise<DeadLetterItem[]> {
    const { data } = await apiClient.get<DeadLetterItem[]>("/sync/dead-letters", { params: { limit } });
    return data;
  },

  async createBranch(payload: { code: string; name: string; city?: string; display_order?: number }): Promise<BranchSummary> {
    const { data } = await apiClient.post<BranchSummary>("/branches", payload);
    return data;
  },

  async listBranchMappings(): Promise<BranchRequestorMapping[]> {
    const { data } = await apiClient.get<BranchRequestorMapping[]>("/branches/mappings");
    return data;
  },

  async upsertBranchMapping(payload: {
    branch_id: string;
    requestor_email: string;
    is_verified: boolean;
    notes?: string;
  }): Promise<BranchRequestorMapping> {
    const { data } = await apiClient.post<BranchRequestorMapping>("/branches/mappings", payload);
    return data;
  },
};
