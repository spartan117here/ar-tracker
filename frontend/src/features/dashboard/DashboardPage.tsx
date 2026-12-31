import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AlertTriangle, CheckCircle2, Clock, FileText, Hourglass, XCircle } from "lucide-react";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Input,
  KpiCard,
  LoadingState,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatDateTime, formatDays, formatHours } from "@/lib/utils";
import { arService } from "@/services/ar-service";

const CHART_COLORS = ["#c9a24b", "#10b981", "#64748b", "#e11d48", "#3b82f6"];

export function DashboardPage() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard-overview", dateFrom, dateTo],
    queryFn: () =>
      arService.getOverview({
        date_from: dateFrom ? new Date(dateFrom).toISOString() : undefined,
        date_to: dateTo ? new Date(dateTo).toISOString() : undefined,
      }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">Executive Overview</h1>
          <p className="mt-1 text-xs text-slate-400">
            Live approval workflow status across all monitored branches.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-40"
            aria-label="Date from"
          />
          <span className="text-xs text-slate-500">to</span>
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="w-40"
            aria-label="Date to"
          />
        </div>
      </div>

      {isLoading && <LoadingState />}
      {error && <ErrorBanner message={extractApiError(error)} />}

      {data && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard
              label="Total AR Requests"
              value={data.total_requests}
              sublabel={`Strategy: ${data.workflow_strategy}`}
              icon={<FileText className="h-5 w-5" />}
            />
            <KpiCard
              label="In Progress"
              value={data.in_progress_count}
              sublabel="Active workflow items"
              icon={<Hourglass className="h-5 w-5" />}
              accent
            />
            <KpiCard
              label="Completed"
              value={data.completed_count}
              sublabel={`Avg completion: ${formatHours(data.average_completion_hours)}`}
              icon={<CheckCircle2 className="h-5 w-5" />}
            />
            <KpiCard
              label="Pending Recipient Actions"
              value={data.pending_recipient_actions}
              sublabel={`${data.cancelled_count} cancelled requests`}
              icon={<Clock className="h-5 w-5" />}
              accent
            />
          </div>

          {data.oldest_outstanding_request && (
            <Card className="border-amber-500/30 bg-amber-500/5 px-5 py-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 text-sm">
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <span className="font-medium text-slate-200">Oldest Outstanding Request:</span>
                  <Link
                    to={`/ar-requests/${data.oldest_outstanding_request.id}`}
                    className="font-semibold text-gold-300 hover:underline"
                  >
                    {data.oldest_outstanding_request.request_number}
                  </Link>
                  <span className="text-xs text-slate-400">
                    {data.oldest_outstanding_request.requestor_email}
                  </span>
                </div>
                <Badge tone="amber">{formatDays(data.oldest_outstanding_request.days_open)} open</Badge>
              </div>
            </Card>
          )}

          {data.total_requests === 0 ? (
            <Card>
              <EmptyState
                title="No AR records imported yet"
                description="Your PostgreSQL database is connected and ready. No mock or fabricated figures are displayed. Once historical records are imported from Google Sheets or received via webhook, live metrics and charts will appear here."
                action={
                  <Link
                    to="/sync"
                    className="inline-flex items-center rounded-lg border border-gold-500/40 bg-gold-500/15 px-4 py-2 text-xs font-semibold text-gold-300 hover:bg-gold-500/25"
                  >
                    Check Synchronization Status
                  </Link>
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader title="Status Distribution" subtitle="Breakdown by overall AR status" />
                <div className="h-72 p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.status_distribution}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={95}
                        paddingAngle={3}
                      >
                        {data.status_distribution.map((entry, idx) => (
                          <Cell key={entry.status} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid #1e2a45",
                          borderRadius: "8px",
                          color: "#f1f5f9",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </Card>

              <Card>
                <CardHeader title="Branch-wise AR Distribution" subtitle="Requests by verified branch mapping" />
                <div className="h-72 p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.branch_distribution}>
                      <XAxis dataKey="branch" stroke="#94a3b8" fontSize={11} />
                      <YAxis stroke="#94a3b8" fontSize={11} allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "1px solid #1e2a45",
                          borderRadius: "8px",
                          color: "#f1f5f9",
                        }}
                      />
                      <Bar dataKey="count" fill="#c9a24b" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </Card>
            </div>
          )}

          <Card>
            <CardHeader title="Recent AR Activity" subtitle="Latest field-level changes detected by sync" />
            {data.recent_activity.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-400">
                No synchronization activity recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-navy-700/60">
                {data.recent_activity.map((item) => (
                  <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs">
                    <div>
                      <span className="font-semibold text-slate-200">{item.field_changed}</span>
                      <span className="mx-2 text-slate-500">·</span>
                      <span className="text-slate-400">
                        {item.previous_value ?? "—"} →{" "}
                        <span className="text-gold-300">{item.new_value ?? "—"}</span>
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-slate-500">
                      <Badge tone="slate">{item.change_origin}</Badge>
                      <span>{formatDateTime(item.event_timestamp)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {data.cancelled_count > 0 && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <XCircle className="h-3.5 w-3.5 text-rose-400" />
              <span>{data.cancelled_count} cancelled AR request(s) excluded from pending duration metrics.</span>
            </div>
          )}
        </>
      )}
    </div>
  );
}
