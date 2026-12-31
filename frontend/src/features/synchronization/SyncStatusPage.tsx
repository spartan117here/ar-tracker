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
  const deadLettersQuery = useQuery({
    queryKey: ["sync-dead-letters"],
    queryFn: () => arService.listDeadLetters(50),
    enabled: Boolean(user?.can_manage_sync),
  });

  const reconcileMutation = useMutation({
    mutationFn: () => arService.triggerReconcile(false),
    onSuccess: (res) => {
      setActionError(null);
      setActionMessage(`Reconciliation result: ${JSON.stringify(res)}`);
      queryClient.invalidateQueries({ queryKey: ["sync-status"] });
      queryClient.invalidateQueries({ queryKey: ["sync-logs"] });
      queryClient.invalidateQueries({ queryKey: ["sync-dead-letters"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
    },
    onError: (err) => setActionError(extractApiError(err)),
  });

  const dryRunMutation = useMutation({
    mutationFn: () => arService.triggerReconcile(true),
    onSuccess: (res) => {
      setActionError(null);
      setActionMessage(`Dry-run (no DB writes): ${JSON.stringify(res)}`);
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
      queryClient.invalidateQueries({ queryKey: ["sync-dead-letters"] });
    },
    onError: (err) => setActionError(extractApiError(err)),
  });

  const st = statusQuery.data;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">Synchronization Status</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Last successful sync:{" "}
            <span className="text-slate-200">
              {st?.last_successful_sync?.completed_at
                ? formatDateTime(st.last_successful_sync.completed_at)
                : "Not synced yet"}
            </span>
          </p>
        </div>
        {user?.can_manage_sync && (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => dryRunMutation.mutate()}
              disabled={dryRunMutation.isPending}
            >
              Dry-Run Check
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => retryMutation.mutate()}
              disabled={retryMutation.isPending}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Retry Failed
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => reconcileMutation.mutate()}
              disabled={reconcileMutation.isPending}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Run Sync
            </Button>
          </div>
        )}
      </div>

      {actionError && <ErrorBanner message={actionError} />}
      {actionMessage && (
        <div className="break-words rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-3 font-mono text-[11px] text-gold-200">
          {actionMessage}
        </div>
      )}

      {statusQuery.isLoading && <LoadingState />}
      {statusQuery.error && <ErrorBanner message={extractApiError(statusQuery.error)} />}

      {st && (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <KpiCard
              label="Google Sheets API"
              value={st.google_sheets_configured ? "Ready" : "Pending"}
              sublabel={st.reconciliation_enabled ? `Polling ${st.reconciliation_interval_minutes}m` : "Polling off"}
              icon={<CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />}
            />
            <KpiCard
              label="Webhook"
              value={st.webhook_enabled ? "Enabled" : "Disabled"}
              sublabel="HMAC-SHA256"
              icon={<RefreshCw className="h-4 w-4 sm:h-5 sm:w-5" />}
            />
            <KpiCard
              label="Dead-Letters"
              value={st.dead_letter_pending_count}
              sublabel="Pending retry"
              icon={<AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5" />}
              accent={st.dead_letter_pending_count > 0}
            />
            <KpiCard
              label="Exhausted"
              value={st.dead_letter_exhausted_count}
              sublabel="Needs review"
              icon={<AlertTriangle className="h-4 w-4 sm:h-5 sm:w-5" />}
            />
          </div>

          <Card>
            <CardHeader title="Synchronization Execution Logs" />
            {logsQuery.isLoading && <LoadingState />}
            {logsQuery.data && logsQuery.data.length === 0 ? (
              <EmptyState
                title="No sync executions recorded yet"
                description="Once an import or reconciliation runs, scan/insert/update/unchanged/error counts will appear here."
              />
            ) : (
              logsQuery.data && (
                <>
                  <div className="divide-y divide-navy-700/60 md:hidden">
                    {logsQuery.data.map((log) => (
                      <div key={log.id} className="p-4 text-xs space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-100">{log.sync_type}</span>
                          <Badge tone={statusBadgeTone(log.status)}>{log.status}</Badge>
                        </div>
                        <p className="text-slate-400">{formatDateTime(log.started_at)}</p>
                        <p className="text-slate-300">
                          Scan {log.rows_scanned} · Ins <span className="text-emerald-300">{log.rows_inserted}</span> · Upd{" "}
                          <span className="text-gold-300">{log.rows_updated}</span> · Unchg {log.rows_unchanged} · Err{" "}
                          <span className="text-rose-300">{log.error_count}</span>
                        </p>
                      </div>
                    ))}
                  </div>
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full min-w-[780px] text-left text-xs">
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
                </>
              )
            )}
          </Card>

          {user?.can_manage_sync && (
            <Card>
              <CardHeader
                title="Failed Records (Dead-Letter Queue)"
                subtitle="Administrator-only inspection of failed sync payloads"
              />
              {deadLettersQuery.isLoading && <LoadingState />}
              {deadLettersQuery.data && deadLettersQuery.data.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-400">
                  No failed records in the dead-letter queue.
                </div>
              ) : (
                deadLettersQuery.data && (
                  <div className="divide-y divide-navy-700/60">
                    {deadLettersQuery.data.map((dl) => (
                      <div key={dl.id} className="p-4 text-xs space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-100">
                            {dl.request_number ?? dl.source_response_id ?? "Unknown row"}
                          </span>
                          <Badge tone={statusBadgeTone(dl.status)}>{dl.status}</Badge>
                        </div>
                        <p className="text-rose-300">{dl.error_type}: {dl.error_message}</p>
                        <p className="text-slate-500">
                          Retries: {dl.retry_count}/{dl.max_retries} · Source: {dl.source} · {formatDateTime(dl.created_at)}
                        </p>
                      </div>
                    ))}
                  </div>
                )
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
