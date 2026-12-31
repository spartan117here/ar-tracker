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
import { AlertTriangle, CheckCircle2, ChevronRight, Clock, FileText, Hourglass, XCircle } from "lucide-react";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Input,
  KpiCard,
  SkeletonCard,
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

  const personSummaryQuery = useQuery({
    queryKey: ["pending-recipients", "dashboard-top"],
    queryFn: () => arService.listPendingByRecipient(),
  });

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">Executive Overview</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Mobile-first priority view of pending ARs and bottlenecks.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
          <Input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="sm:w-40"
            aria-label="Date from"
          />
          <Input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="sm:w-40"
            aria-label="Date to"
          />
        </div>
      </div>

      {isLoading && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}
      {error && <ErrorBanner message={extractApiError(error)} />}

      {data && (
        <>
          {/* Priority 1: Pending AR & Immediate Attention KPIs */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <KpiCard
              label="Pending Actions"
              value={data.pending_recipient_actions}
              sublabel="Needs response"
              icon={<Clock className="h-4 w-4 sm:h-5 sm:w-5" />}
              accent
            />
            <KpiCard
              label="In Progress"
              value={data.in_progress_count}
              sublabel="Active ARs"
              icon={<Hourglass className="h-4 w-4 sm:h-5 sm:w-5" />}
              accent
            />
            <KpiCard
              label="Completed"
              value={data.completed_count}
              sublabel={`Avg ${formatHours(data.average_completion_hours)}`}
              icon={<CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />}
            />
            <KpiCard
              label="Cancelled"
              value={data.cancelled_count}
              sublabel={`${data.total_requests} total ARs`}
              icon={<XCircle className="h-4 w-4 sm:h-5 sm:w-5" />}
            />
          </div>

          {/* Priority 3: Oldest Outstanding Request */}
          {data.oldest_outstanding_request && (
            <Link to={`/ar-requests/${data.oldest_outstanding_request.id}`} className="block">
              <Card className="border-amber-500/35 bg-amber-500/5 px-4 py-3.5 transition-colors active:bg-amber-500/10 hover:bg-amber-500/10">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>Oldest Outstanding Request</span>
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-slate-100">
                      {data.oldest_outstanding_request.request_number}
                      <span className="ml-2 text-xs font-normal text-slate-400">
                        {data.oldest_outstanding_request.branch_name ?? "Unmapped"}
                      </span>
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {data.oldest_outstanding_request.requestor_email}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone="amber">{formatDays(data.oldest_outstanding_request.days_open)}</Badge>
                    <ChevronRight className="h-4 w-4 text-slate-500" />
                  </div>
                </div>
              </Card>
            </Link>
          )}

          {/* Priority 2: Person-wise Pending Summary */}
          {personSummaryQuery.data && personSummaryQuery.data.length > 0 && (
            <Card>
              <CardHeader
                title="Person-wise Pending Count"
                subtitle="Tap Pending Tracker for full drill-down"
                action={
                  <Link to="/pending" className="text-xs font-medium text-gold-300 hover:underline">
                    View all
                  </Link>
                }
              />
              <div className="divide-y divide-navy-700/60">
                {personSummaryQuery.data.slice(0, 5).map((person) => (
                  <Link
                    key={person.recipient_email}
                    to="/pending"
                    className="flex min-h-[52px] items-center justify-between gap-3 px-4 py-3 hover:bg-navy-800/50 active:bg-navy-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-100">{person.recipient_email}</p>
                      <p className="text-xs text-slate-400">
                        Oldest: {formatDays(person.oldest_pending_days)} · Done: {person.completed_count}
                      </p>
                    </div>
                    <Badge tone={person.pending_count > 0 ? "gold" : "slate"}>{person.pending_count} pending</Badge>
                  </Link>
                ))}
              </div>
            </Card>
          )}

          {data.total_requests === 0 ? (
            <Card>
              <EmptyState
                title="No AR records imported yet"
                description="No mock or fabricated figures are displayed. Once historical records are imported from Google Sheets or received via webhook, live KPIs, person-wise counts, and charts will appear here."
                action={
                  <Link
                    to="/sync"
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-gold-500/40 bg-gold-500/15 px-4 py-2.5 text-xs font-semibold text-gold-300 hover:bg-gold-500/25"
                  >
                    Check Sync Status
                  </Link>
                }
              />
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
              <Card>
                <CardHeader title="Status Distribution" subtitle="Overall AR status" />
                <div className="h-60 p-3 sm:h-72 sm:p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={data.status_distribution}
                        dataKey="count"
                        nameKey="status"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={82}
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
                <CardHeader title="Branch-wise ARs" subtitle="Verified branch mapping" />
                <div className="h-60 p-3 sm:h-72 sm:p-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.branch_distribution}>
                      <XAxis dataKey="branch" stroke="#94a3b8" fontSize={10} interval={0} angle={-20} textAnchor="end" height={48} />
                      <YAxis stroke="#94a3b8" fontSize={10} allowDecimals={false} width={32} />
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

          {/* Recent Activity */}
          <Card>
            <CardHeader
              title="Recent AR Activity"
              subtitle={`Total ARs tracked: ${data.total_requests} · Strategy: ${data.workflow_strategy}`}
              action={<FileText className="h-4 w-4 text-slate-500" />}
            />
            {data.recent_activity.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-slate-400">
                No synchronization activity recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-navy-700/60">
                {data.recent_activity.map((item) => (
                  <div key={item.id} className="flex flex-col gap-1 px-4 py-3 text-xs sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <span className="font-semibold text-slate-200">{item.field_changed}</span>
                      <p className="truncate text-slate-400">
                        {item.previous_value ?? "—"} →{" "}
                        <span className="text-gold-300">{item.new_value ?? "—"}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-slate-500">
                      <Badge tone="slate">{item.change_origin}</Badge>
                      <span>{formatDateTime(item.event_timestamp)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
