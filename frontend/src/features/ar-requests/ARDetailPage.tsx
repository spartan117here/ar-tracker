import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ExternalLink, Lock } from "lucide-react";
import {
  Badge,
  Card,
  CardHeader,
  ErrorBanner,
  LoadingState,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatDateTime, formatDays, formatHours, statusBadgeTone } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function ARDetailPage() {
  const { id = "" } = useParams();

  const detailQuery = useQuery({
    queryKey: ["ar-detail", id],
    queryFn: () => arService.getRequestDetail(id),
    enabled: Boolean(id),
  });
  const historyQuery = useQuery({
    queryKey: ["ar-history", id],
    queryFn: () => arService.getRequestHistory(id),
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/ar-requests" className="mb-2 inline-flex items-center gap-1 text-xs text-slate-400 hover:text-gold-300">
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to All AR Requests
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-bold tracking-tight text-slate-100">{ar.request_number}</h1>
            <Badge tone={statusBadgeTone(ar.overall_status)}>{ar.overall_status}</Badge>
            <Badge tone="slate">Revision {ar.revision_number}</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-400">{ar.workflow_summary}</p>
        </div>
        {ar.edit_response_url && (
          <a
            href={ar.edit_response_url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy-600 bg-navy-800 px-3 py-2 text-xs text-slate-200 hover:border-gold-500/40 hover:text-gold-300"
          >
            Original Form Response
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {/* Request Metadata */}
      <Card className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Requestor</p>
          <p className="mt-1 text-sm font-medium text-slate-100">{ar.requestor_email}</p>
          {ar.requestor_participant_id && (
            <p className="text-[11px] text-slate-400">ID: {ar.requestor_participant_id}</p>
          )}
        </div>
        {ar.branch_name && (
          <div>
            <p className="text-[11px] uppercase tracking-wider text-slate-500">Branch</p>
            <p className="mt-1 text-sm font-medium text-slate-100">{ar.branch_name}</p>
          </div>
        )}
        <div>
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Submitted At</p>
          <p className="mt-1 text-sm font-medium text-slate-100">{formatDateTime(ar.submitted_at)}</p>
        </div>
        <div>
          <p className="text-[11px] uppercase tracking-wider text-slate-500">Response ID</p>
          <p className="mt-1 truncate font-mono text-xs text-slate-300">{ar.response_id}</p>
        </div>
      </Card>

      {/* Recipient Workflow Timeline */}
      <Card>
        <CardHeader
          title="Recipient Workflow Timeline"
          subtitle={`Strategy: ${ar.workflow_strategy} · ${ar.recipients.length} recipient(s)`}
        />
        <div className="divide-y divide-navy-700/60">
          {ar.recipients.map((rec) => (
            <div key={rec.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-navy-600 bg-navy-900 text-xs font-semibold text-gold-300">
                    {rec.recipient_order ?? rec.recipient_slot}
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-100">{rec.recipient_email}</span>
                      {rec.participant_id && (
                        <span className="font-mono text-[11px] text-slate-500">({rec.participant_id})</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-400">{rec.role ?? "Role not specified"}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {rec.recipient_status && <Badge tone="slate">Source: {rec.recipient_status}</Badge>}
                  <Badge tone={statusBadgeTone(rec.workflow_state)}>
                    {rec.workflow_state.replace("_", " ")}
                  </Badge>
                  {rec.pending_days !== null && (
                    <Badge tone="gold">{formatDays(rec.pending_days)} pending</Badge>
                  )}
                  {rec.response_hours !== null && (
                    <Badge tone="emerald">Responded in {formatHours(rec.response_hours)}</Badge>
                  )}
                </div>
              </div>

              <p className="mt-3 rounded-lg bg-navy-900/70 px-3 py-2 text-xs text-slate-400">
                {rec.explanation}
              </p>

              <div className="mt-3 grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
                <div>
                  <span className="text-slate-500">Issued: </span>
                  <span className="text-slate-300">{formatDateTime(rec.issue_date)}</span>
                </div>
                <div>
                  <span className="text-slate-500">Responded: </span>
                  <span className="text-slate-300">{formatDateTime(rec.response_date)}</span>
                </div>
                <div>
                  <span className="text-slate-500">Slot: </span>
                  <span className="text-slate-300">Recipient {rec.recipient_slot}</span>
                </div>
              </div>

              {rec.comment && (
                <div className="mt-3 text-xs">
                  <span className="font-medium text-slate-400">Comment: </span>
                  <span className="text-slate-200">{rec.comment}</span>
                </div>
              )}

              {rec.private_message && (
                <div className="mt-2 flex items-start gap-2 rounded-lg border border-gold-500/20 bg-gold-500/5 px-3 py-2 text-xs">
                  <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold-400" />
                  <div>
                    <span className="font-medium text-gold-300">Private Message: </span>
                    <span className="text-slate-300">{rec.private_message}</span>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </Card>

      {/* Revisions & Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Revision Lineage" subtitle="All revisions linked to this AR number" />
          <div className="divide-y divide-navy-700/60">
            {revisionsQuery.data?.length ? (
              revisionsQuery.data.map((rev) => (
                <div key={rev.id} className="flex items-center justify-between gap-3 px-5 py-3 text-xs">
                  <div>
                    <Link
                      to={`/ar-requests/${rev.ar_request_id}`}
                      className="font-semibold text-gold-300 hover:underline"
                    >
                      Revision {rev.revision_number}
                    </Link>
                    <p className="text-slate-400">{rev.change_summary ?? "—"}</p>
                  </div>
                  <div className="text-right">
                    <Badge tone={statusBadgeTone(rev.overall_status_snapshot)}>
                      {rev.overall_status_snapshot}
                    </Badge>
                    <p className="mt-1 text-[11px] text-slate-500">{formatDateTime(rev.revision_detected_at)}</p>
                  </div>
                </div>
              ))
            ) : (
              <p className="px-5 py-6 text-center text-xs text-slate-500">No revision records found.</p>
            )}
          </div>
        </Card>

        <Card>
          <CardHeader title="Audit Activity History" subtitle="Field-level sync changes" />
          <div className="divide-y divide-navy-700/60">
            {historyQuery.data?.length ? (
              historyQuery.data.map((h) => (
                <div key={h.id} className="px-5 py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">{h.field_changed}</span>
                    <span className="text-[11px] text-slate-500">{formatDateTime(h.event_timestamp)}</span>
                  </div>
                  <p className="mt-0.5 text-slate-400">
                    {h.previous_value ?? "—"} → <span className="text-gold-300">{h.new_value ?? "—"}</span>
                  </p>
                </div>
              ))
            ) : (
              <p className="px-5 py-6 text-center text-xs text-slate-500">No activity entries found.</p>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
