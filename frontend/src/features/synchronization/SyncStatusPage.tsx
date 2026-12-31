import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, RefreshCw, RotateCcw } from "lucide-react";
import { useAuth } from "@/app/providers/AuthProvider";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  KpiCard,
  LoadingState,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatDateTime, statusBadgeTone } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function SyncStatusPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const statusQuery = useQuery({
    queryKey: ["sync-status"],
    queryFn: () => arService.getSyncStatus(),
  });
  const logsQuery = useQuery({
    queryKey: ["sync-logs"],
    queryFn: () => arService.listSyncLogs(50),
  });

  const reconcileMutation = useMutation({
    mutationFn: () => arService.triggerReconcile(false),
    onSuccess: (res) => {
      setActionError(null);
      setActionMessage(`Reconciliation result: ${JSON.stringify(res)}`);
      queryClient.invalidateQueries({ queryKey: ["sync-status"] });
      queryClient.invalidateQueries({ queryKey: ["sync-logs"] });
    },
    onError: (err) => setActionError(extractApiError(err)),
  });

  const retryMutation = useMutation({
    mutationFn: () => arService.retryFailed(),
    onSuccess: (res) => {
      setActionError(null);
      setActionMessage(`Retry result: ${JSON.stringify(res)}`);
      queryClient.invalidateQueries({ queryKey: ["sync-status"] });
      queryClient.invalidateQueries({ queryKey: ["sync-logs"] });
    },
    onError: (err) => setActionError(extractApiError(err)),
  });

  const st = statusQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">Synchronization Status</h1>
          <p className="mt-1 text-xs text-slate-400">
            Monitor Google Sheets ingestion, Apps Script webhooks, reconciliation runs, and dead-letter queue.
          </p>
        </div>
        {user?.can_manage_sync && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => retryMutation.mutate()}
              disabled={retryMutation.isPending}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Dead-Letters
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => reconcileMutation.mutate()}
              disabled={reconcileMutation.isPending}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Run Reconciliation
            </Button>
          </div>
        )}
      </div>

      {actionError && <ErrorBanner message={actionError} />}
      {actionMessage && (
        <div className="rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 text-xs text-gold-200">
          {actionMessage}
        </div>
      )}

      {statusQuery.isLoading && <LoadingState />}
      {statusQuery.error && <ErrorBanner message={extractApiError(statusQuery.error)} />}

      {st && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Google Sheets API"
              value={st.google_sheets_configured ? "Configured" : "Pending Setup"}
              sublabel={st.reconciliation_enabled ? `Every ${st.reconciliation_interval_minutes} min` : "Scheduler paused"}
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Webhook Receiver"
              value={st.webhook_enabled ? "Enabled" : "Disabled"}
              sublabel="Authenticated via secret/HMAC"
              icon={<RefreshCw className="h-5 w-5" />}
            />
            <KpiCard
              label="Dead-Letter Pending"
              value={st.dead_letter_pending_count}
              sublabel="Awaiting bounded retry"
              icon={<AlertTriangle className="h-5 w-5" />}
              accent={st.dead_letter_pending_count > 0}
            />
            <KpiCard
              label="Dead-Letter Exhausted"
              value={st.dead_letter_exhausted_count}
              sublabel="Manual inspection required"
              icon={<AlertTriangle className="h-5 w-5" />}
            />
          </div>

          <Card>
            <CardHeader title="Synchronization Execution Logs" />
            {logsQuery.isLoading && <LoadingState />}
            {logsQuery.data && logsQuery.data.length === 0 ? (
              <EmptyState
                title="No sync executions recorded yet"
                description="Once Google Sheets credentials are provided and an import or webhook runs, detailed scan/insert/update/unchanged counts will appear here."
              />
            ) : (
              logsQuery.data && (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left text-xs">
                    <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">Type</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3">Started</th>
                        <th className="px-4 py-3">Scanned</th>
                        <th className="px-4 py-3">Inserted</th>
                        <th className="px-4 py-3">Updated</th>
                        <th className="px-4 py-3">Unchanged</th>
                        <th className="px-4 py-3">Errors</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy-700/50">
                      {logsQuery.data.map((log) => (
                        <tr key={log.id} className="hover:bg-navy-800/50">
                          <td className="px-4 py-3 font-medium text-slate-200">{log.sync_type}</td>
                          <td className="px-4 py-3">
                            <Badge tone={statusBadgeTone(log.status)}>{log.status}</Badge>
                          </td>
                          <td className="px-4 py-3 text-slate-400">{formatDateTime(log.started_at)}</td>
                          <td className="px-4 py-3 text-slate-300">{log.rows_scanned}</td>
                          <td className="px-4 py-3 text-emerald-300">{log.rows_inserted}</td>
                          <td className="px-4 py-3 text-gold-300">{log.rows_updated}</td>
                          <td className="px-4 py-3 text-slate-400">{log.rows_unchanged}</td>
                          <td className="px-4 py-3 text-rose-300">{log.error_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            )}
          </Card>
        </>
      )}
    </div>
  );
}
