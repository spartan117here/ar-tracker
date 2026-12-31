import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock, ExternalLink, Lock, Hourglass } from "lucide-react";
import {
  Badge,
  Card,
  CardHeader,
  ErrorBanner,
  LoadingState,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatDateTime, formatDaysLong, formatHours, statusBadgeTone } from "@/lib/utils";
import { arService } from "@/services/ar-service";

function friendlyStateLabel(state: string): string {
  switch (state) {
    case "pending_action":
      return "Pending";
    case "awaiting_turn":
      return "Waiting";
    case "responded":
      return "Done";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    default:
      return state;
  }
}

export function ARDetailPage() {
  const { id = "" } = useParams();

  const detailQuery = useQuery({
    queryKey: ["ar-detail", id],
    queryFn: () => arService.getRequestDetail(id),
    enabled: Boolean(id),
  });
  const revisionsQuery = useQuery({
    queryKey: ["ar-revisions", id],
    queryFn: () => arService.getRequestRevisions(id),
    enabled: Boolean(id),
  });

  if (detailQuery.isLoading) return <LoadingState />;
  if (detailQuery.error) return <ErrorBanner message={extractApiError(detailQuery.error)} />;
  const ar = detailQuery.data;
  if (!ar) return null;

  const waitingOn = ar.recipients.filter((r) => r.is_actionable).map((r) => r.recipient_email);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      {/* Clean Header */}
      <div className="space-y-2.5">
        <Link to="/ar-requests" className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-gold-300">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Requests
        </Link>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl font-bold tracking-tight text-slate-100">AR #{ar.request_number}</h1>
            <Badge tone={statusBadgeTone(ar.overall_status)}>{ar.overall_status}</Badge>
            {ar.revision_number > 0 && <Badge tone="slate">Rev {ar.revision_number}</Badge>}
          </div>

          {ar.edit_response_url && (
            <a
              href={ar.edit_response_url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-navy-600 bg-navy-800 px-3 py-2 text-xs font-medium text-slate-200 hover:border-gold-500/40 hover:text-gold-300"
            >
              View Form
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {waitingOn.length > 0 && (
          <p className="text-xs text-slate-400">
            Waiting on <span className="font-semibold text-gold-300">{waitingOn.join(", ")}</span>
          </p>
        )}
      </div>

      {/* Essential Info Card */}
      <Card className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-5">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Raised By</p>
          <p className="mt-1 break-all text-sm font-semibold text-slate-100">{ar.requestor_email}</p>
        </div>
        <div>
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Submitted</p>
          <p className="mt-1 text-sm font-semibold text-slate-100">{formatDateTime(ar.submitted_at)}</p>
        </div>
        {ar.branch_name && (
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">Branch</p>
            <p className="mt-1 text-sm font-semibold text-slate-100">{ar.branch_name}</p>
          </div>
        )}
      </Card>

      {/* Clean Approval Timeline */}
      <Card>
        <CardHeader
          title="Approval Steps"
          subtitle={`${ar.recipients.length} ${ar.recipients.length === 1 ? "person" : "people"} in this request`}
        />
        <div className="divide-y divide-navy-700/60">
          {ar.recipients.map((rec) => {
            const isDone = rec.workflow_state === "responded" || rec.workflow_state === "completed";
            const isPending = rec.workflow_state === "pending_action";
            return (
              <div key={rec.id} className="p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <div
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                      isDone
                        ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                        : isPending
                          ? "border-gold-500/50 bg-gold-500/15 text-gold-300"
                          : "border-navy-600 bg-navy-900 text-slate-400"
                    }`}
                  >
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4" />
                    ) : isPending ? (
                      <Clock className="h-4 w-4" />
                    ) : (
                      <Hourglass className="h-3.5 w-3.5" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="break-all text-sm font-semibold text-slate-100">{rec.recipient_email}</p>
                        {rec.role && <p className="text-xs text-slate-400">{rec.role}</p>}
                      </div>
                      <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                        <Badge tone={statusBadgeTone(rec.workflow_state)}>
                          {friendlyStateLabel(rec.workflow_state)}
                        </Badge>
                        {rec.pending_days !== null && (
                          <Badge tone="gold">{formatDaysLong(rec.pending_days)}</Badge>
                        )}
                        {rec.response_hours !== null && (
                          <Badge tone="emerald">{formatHours(rec.response_hours)}</Badge>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-400">
                      {rec.issue_date && (
                        <span>
                          Sent: <span className="text-slate-200">{formatDateTime(rec.issue_date)}</span>
                        </span>
                      )}
                      {rec.response_date && (
                        <span>
                          Replied: <span className="text-slate-200">{formatDateTime(rec.response_date)}</span>
                        </span>
                      )}
                    </div>

                    {rec.comment && (
                      <p className="rounded-lg bg-navy-900/70 px-3 py-2 text-xs text-slate-200">
                        {rec.comment}
                      </p>
                    )}

                    {rec.private_message && (
                      <div className="flex items-start gap-2 rounded-lg border border-gold-500/20 bg-gold-500/5 px-3 py-2 text-xs">
                        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-400" />
                        <span className="text-slate-300">{rec.private_message}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Only show Revision History if there are multiple revisions */}
      {revisionsQuery.data && revisionsQuery.data.length > 1 && (
        <Card>
          <CardHeader title="Revision History" />
          <div className="divide-y divide-navy-700/60">
            {revisionsQuery.data.map((rev) => (
              <div key={rev.id} className="flex items-center justify-between gap-3 px-4 py-3 text-xs sm:px-5">
                <Link to={`/ar-requests/${rev.ar_request_id}`} className="font-semibold text-gold-300 hover:underline">
                  Rev {rev.revision_number}
                </Link>
                <div className="flex items-center gap-2">
                  <Badge tone={statusBadgeTone(rev.overall_status_snapshot)}>
                    {rev.overall_status_snapshot}
                  </Badge>
                  <span className="text-slate-500">{formatDateTime(rev.revision_detected_at)}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
