import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingState,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatHours } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function RecipientAnalyticsPage() {
  const [thresholdDays, setThresholdDays] = useState(7);

  const { data, isLoading, error } = useQuery({
    queryKey: ["recipient-analytics", thresholdDays],
    queryFn: () => arService.getRecipientAnalytics(thresholdDays),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">Recipient Analytics</h1>
          <p className="mt-1 text-xs text-slate-400">
            Workload, completion rate, average response time, and long-pending counts per recipient.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <span>Long-pending threshold (days):</span>
          <Input
            type="number"
            min={1}
            value={thresholdDays}
            onChange={(e) => setThresholdDays(Math.max(1, Number(e.target.value) || 7))}
            className="w-20"
          />
        </div>
      </div>

      {isLoading && <LoadingState />}
      {error && <ErrorBanner message={extractApiError(error)} />}

      {data && (
        <Card className="overflow-hidden">
          <CardHeader title="Recipient Performance & Workload" />
          {data.length === 0 ? (
            <EmptyState
              title="No recipient analytics yet"
              description="Metrics will populate automatically after AR records are imported."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Assigned</th>
                    <th className="px-4 py-3">Pending</th>
                    <th className="px-4 py-3">Completed</th>
                    <th className="px-4 py-3">Avg Response Time</th>
                    <th className="px-4 py-3">Long-Pending (≥{thresholdDays}d)</th>
                    <th className="px-4 py-3">Role Breakdown</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-700/50">
                  {data.map((r) => (
                    <tr key={r.recipient_email} className="hover:bg-navy-800/50">
                      <td className="px-4 py-3 font-medium text-gold-300">{r.recipient_email}</td>
                      <td className="px-4 py-3 text-slate-200">{r.total_assigned}</td>
                      <td className="px-4 py-3">
                        <Badge tone={r.pending_count > 0 ? "gold" : "slate"}>{r.pending_count}</Badge>
                      </td>
                      <td className="px-4 py-3 text-emerald-300">{r.completed_count}</td>
                      <td className="px-4 py-3 text-slate-300">{formatHours(r.average_response_hours)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={r.long_pending_count > 0 ? "rose" : "slate"}>{r.long_pending_count}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {Object.entries(r.role_breakdown)
                          .map(([role, cnt]) => `${role} (${cnt})`)
                          .join(", ") || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
