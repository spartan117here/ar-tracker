import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Hourglass,
  MessageSquareMore,
  XCircle,
} from "lucide-react";
import { DateRangePicker } from "@/components/filters/DateRangePicker";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  KpiCard,
  SkeletonCard,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatDays, formatDaysLong, formatHours, statusBadgeTone } from "@/lib/utils";
import { arService } from "@/services/ar-service";

const STATUS_STYLE: Record<string, { bar: string; dot: string; label: string }> = {
  complete: { bar: "bg-emerald-500", dot: "bg-emerald-500", label: "Completed" },
  completed: { bar: "bg-emerald-500", dot: "bg-emerald-500", label: "Completed" },
  "in progress": { bar: "bg-gold-500", dot: "bg-gold-500", label: "In Progress" },
  "more info requested": { bar: "bg-amber-500", dot: "bg-amber-500", label: "More Info" },
  cancelled: { bar: "bg-rose-500", dot: "bg-rose-500", label: "Cancelled" },
  canceled: { bar: "bg-rose-500", dot: "bg-rose-500", label: "Cancelled" },
};

function getStatusVisual(status: string) {
  return (
    STATUS_STYLE[status.trim().toLowerCase()] ?? {
      bar: "bg-slate-400",
      dot: "bg-slate-400",
      label: status,
    }
  );
}

export function DashboardPage() {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null);

  const isoFrom = dateFrom ? new Date(`${dateFrom}T00:00:00`).toISOString() : undefined;
  const isoTo = dateTo ? new Date(`${dateTo}T23:59:59.999`).toISOString() : undefined;
  const hasDateFilter = Boolean(dateFrom || dateTo);

  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboard-overview", isoFrom, isoTo],
    queryFn: () => arService.getOverview({ date_from: isoFrom, date_to: isoTo }),
  });

  const personSummaryQuery = useQuery({
    queryKey: ["pending-recipients", isoFrom, isoTo],
    queryFn: () => arService.listPendingByRecipient({ date_from: isoFrom, date_to: isoTo }),
  });

  const filteredRequestsQuery = useQuery({
    queryKey: ["dashboard-filtered-requests", isoFrom, isoTo],
    queryFn: () =>
      arService.listRequests({
        page: 1,
        page_size: 50,
        date_from: isoFrom,
        date_to: isoTo,
        sort_by: "submitted_at",
        sort_dir: "desc",
      }),
    enabled: hasDateFilter,
  });

  const activeStatusItem = data?.status_distribution.find((s) => s.status === selectedStatus) ?? null;
  const moreInfoCount =
    data?.status_distribution.find((s) => s.status.trim().toLowerCase() === "more info requested")?.count ?? 0;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">Overview</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Quick snapshot of approvals and team status.
          </p>
        </div>
        <DateRangePicker
          dateFrom={dateFrom}
          dateTo={dateTo}
          onChange={(from, to) => {
            setDateFrom(from);
            setDateTo(to);
          }}
        />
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
          {/* 4 Distinct KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
            <KpiCard
              label="In Progress"
              value={data.in_progress_count}
              sublabel="Open requests"
              icon={<Hourglass className="h-4 w-4 sm:h-5 sm:w-5" />}
              accent
            />
            <KpiCard
              label="Completed"
              value={data.completed_count}
              sublabel={data.average_completion_hours ? `Avg ${formatHours(data.average_completion_hours)}` : "Finished"}
              icon={<CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5" />}
            />
            <KpiCard
              label="More Info"
              value={moreInfoCount}
              sublabel="Needs details"
              icon={<MessageSquareMore className="h-4 w-4 sm:h-5 sm:w-5" />}
              accent={moreInfoCount > 0}
            />
            <KpiCard
              label="Cancelled"
              value={data.cancelled_count}
              sublabel={`${data.total_requests} total`}
              icon={<XCircle className="h-4 w-4 sm:h-5 sm:w-5" />}
            />
          </div>

          {/* Oldest Outstanding Request */}
          {data.oldest_outstanding_request && (
            <Link to={`/ar-requests/${data.oldest_outstanding_request.id}`} className="block">
              <Card className="border-amber-500/35 bg-amber-500/5 px-4 py-3.5 transition-colors active:bg-amber-500/10 hover:bg-amber-500/10">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      <span>Oldest Pending</span>
                    </div>
                    <p className="mt-1 truncate text-sm font-semibold text-slate-100">
                      AR #{data.oldest_outstanding_request.request_number}
                      {data.oldest_outstanding_request.branch_name && (
                        <span className="ml-2 text-xs font-normal text-slate-400">
                          {data.oldest_outstanding_request.branch_name}
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-400">
                      {data.oldest_outstanding_request.requestor_email}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Badge tone="amber">{formatDaysLong(data.oldest_outstanding_request.days_open)}</Badge>
                    <ChevronRight className="h-4 w-4 text-slate-500" />
                  </div>
                </div>
              </Card>
            </Link>
          )}

          {/* Interactive Status Breakdown */}
          {data.total_requests === 0 ? (
            <Card>
              <EmptyState
                title="No AR records found"
                description="Try selecting a different date range to view requests."
              />
            </Card>
          ) : (
            <Card>
              <CardHeader
                title="Status Breakdown"
                subtitle="Tap any color or status to see exact count"
              />
              <div className="space-y-4 p-4 sm:p-5">
                <div className="flex h-5 w-full overflow-hidden rounded-full bg-navy-800 p-0.5 gap-0.5">
                  {data.status_distribution.map((item) => {
                    const vis = getStatusVisual(item.status);
                    const pct = data.total_requests > 0 ? (item.count / data.total_requests) * 100 : 0;
                    const isActive = selectedStatus === item.status;
                    return (
                      <button
                        key={item.status}
                        type="button"
                        onClick={() => setSelectedStatus(isActive ? null : item.status)}
                        style={{ width: `${Math.max(pct, 3)}%` }}
                        aria-label={`${vis.label}: ${item.count} (${Math.round(pct)}%)`}
                        className={`h-full first:rounded-l-full last:rounded-r-full transition-all ${vis.bar} ${
                          selectedStatus && !isActive ? "opacity-35" : "opacity-100"
                        } ${isActive ? "ring-2 ring-gold-300 ring-offset-1 ring-offset-navy-900" : ""}`}
                      />
                    );
                  })}
                </div>

                {activeStatusItem && (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-gold-500/35 bg-gold-500/10 px-4 py-3 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className={`h-3 w-3 rounded-full ${getStatusVisual(activeStatusItem.status).bar}`} />
                      <div>
                        <p className="font-semibold text-slate-100">
                          {getStatusVisual(activeStatusItem.status).label}: {activeStatusItem.count} request{activeStatusItem.count === 1 ? "" : "s"}
                        </p>
                        <p className="text-slate-400">
                          {Math.round((activeStatusItem.count / data.total_requests) * 100)}% of {data.total_requests} total
                        </p>
                      </div>
                    </div>
                    <Link to="/ar-requests" className="shrink-0 font-semibold text-gold-300 hover:underline">
                      View
                    </Link>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {data.status_distribution.map((item) => {
                    const vis = getStatusVisual(item.status);
                    const pct = data.total_requests > 0 ? Math.round((item.count / data.total_requests) * 100) : 0;
                    const isActive = selectedStatus === item.status;
                    return (
                      <button
                        key={item.status}
                        type="button"
                        onClick={() => setSelectedStatus(isActive ? null : item.status)}
                        className={`flex min-h-[48px] items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                          isActive
                            ? "border-gold-500/50 bg-gold-500/10"
                            : "border-navy-700/70 bg-navy-900/40 hover:bg-navy-800/60"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <span className={`h-3 w-3 shrink-0 rounded-full ${vis.dot}`} />
                          <span className="truncate text-sm font-medium text-slate-100">{vis.label}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-2 text-xs">
                          <span className="font-bold text-slate-100">{item.count}</span>
                          <span className="w-9 text-right text-slate-400">{pct}%</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </Card>
          )}

          {/* Filtered AR List (shown immediately when a date range is selected) */}
          {hasDateFilter && filteredRequestsQuery.data && (
            <Card>
              <CardHeader
                title={`Requests (${filteredRequestsQuery.data.meta.total})`}
                subtitle="Tap any request to view approval steps"
              />
              {filteredRequestsQuery.data.items.length === 0 ? (
                <div className="px-4 py-8 text-center text-xs text-slate-400">
                  No requests found for this date range.
                </div>
              ) : (
                <div className="divide-y divide-navy-700/60">
                  {filteredRequestsQuery.data.items.map((item) => (
                    <Link
                      key={item.id}
                      to={`/ar-requests/${item.id}`}
                      className="flex min-h-[58px] items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-navy-800/50 active:bg-navy-800"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-gold-300">AR #{item.request_number}</span>
                          <Badge tone={statusBadgeTone(item.overall_status)}>
                            {getStatusVisual(item.overall_status).label}
                          </Badge>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-400">
                          {item.current_pending_recipients.length
                            ? `With: ${item.current_pending_recipients.join(", ")}`
                            : item.requestor_email}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 shrink-0 text-slate-500" />
                    </Link>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* Pending by Person (scoped to selected date range) */}
          {personSummaryQuery.data && personSummaryQuery.data.length > 0 && (
            <Card>
              <CardHeader
                title="Pending by Person"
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
                    className="flex min-h-[54px] items-center justify-between gap-3 px-4 py-3 hover:bg-navy-800/50 active:bg-navy-800"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-100">{person.recipient_email}</p>
                      <p className="text-xs text-slate-400">
                        Oldest: {formatDays(person.oldest_pending_days)} · Done: {person.completed_count}
                      </p>
                    </div>
                    <Badge tone={person.pending_count > 0 ? "gold" : "slate"}>{person.pending_count}</Badge>
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
