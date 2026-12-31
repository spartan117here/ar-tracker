import { useQuery } from "@tanstack/react-query";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  LoadingState,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatHours } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function BranchAnalyticsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["branch-analytics"],
    queryFn: () => arService.getBranchAnalytics(),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-100">Branch Analytics</h1>
        <p className="mt-1 text-xs text-slate-400">
          Supports all 11 PSM branches using verified branch-to-requestor email mappings.
        </p>
      </div>

      {isLoading && <LoadingState />}
      {error && <ErrorBanner message={extractApiError(error)} />}

      {data && data.length === 0 ? (
        <Card>
          <EmptyState
            title="No branches configured or ARs imported yet"
            description="Add the 11 verified branch mappings in PostgreSQL to view branch-wise AR counts and completion durations."
          />
        </Card>
      ) : (
        data && (
          <>
            <Card>
              <CardHeader title="Requests by Branch" subtitle="Total vs Completed" />
              <div className="h-72 p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data}>
                    <XAxis dataKey="branch_name" stroke="#94a3b8" fontSize={11} />
                    <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid #1e2a45",
                        borderRadius: "8px",
                        color: "#f1f5f9",
                      }}
                    />
                    <Bar dataKey="total_requests" name="Total" fill="#c9a24b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed_count" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader title="Branch Summary Table" />
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Completed</th>
                      <th className="px-4 py-3">In Progress</th>
                      <th className="px-4 py-3">Cancelled</th>
                      <th className="px-4 py-3">Pending Actions</th>
                      <th className="px-4 py-3">Avg Completion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-700/50">
                    {data.map((b) => (
                      <tr key={b.branch_code} className="hover:bg-navy-800/50">
                        <td className="px-4 py-3 font-mono text-slate-400">{b.branch_code}</td>
                        <td className="px-4 py-3 font-medium text-slate-100">{b.branch_name}</td>
                        <td className="px-4 py-3 text-slate-200">{b.total_requests}</td>
                        <td className="px-4 py-3 text-emerald-300">{b.completed_count}</td>
                        <td className="px-4 py-3 text-gold-300">{b.in_progress_count}</td>
                        <td className="px-4 py-3 text-rose-300">{b.cancelled_count}</td>
                        <td className="px-4 py-3">
                          <Badge tone={b.pending_recipient_actions > 0 ? "gold" : "slate"}>
                            {b.pending_recipient_actions}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{formatHours(b.average_completion_hours)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )
      )}
    </div>
  );
}
