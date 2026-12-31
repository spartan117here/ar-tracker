import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingState,
  Select,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatDate, formatDays, statusBadgeTone } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function PendingTrackerPage() {
  const [selectedPerson, setSelectedPerson] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [branchId, setBranchId] = useState("");
  const [minDays, setMinDays] = useState("");
  const [page, setPage] = useState(1);

  const branchesQuery = useQuery({
    queryKey: ["branches"],
    queryFn: () => arService.listBranches(),
  });

  const summaryQuery = useQuery({
    queryKey: ["pending-recipients", branchId],
    queryFn: () => arService.listPendingByRecipient({ branch_id: branchId || undefined }),
  });

  const listQuery = useQuery({
    queryKey: ["pending-list", page, selectedPerson, roleFilter, branchId, minDays],
    queryFn: () =>
      arService.listPending({
        page,
        page_size: 25,
        person: selectedPerson || undefined,
        role: roleFilter || undefined,
        branch_id: branchId || undefined,
        min_days_pending: minDays ? Number(minDays) : undefined,
      }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-100">Pending Tracker</h1>
        <p className="mt-1 text-xs text-slate-400">
          Person-wise pending approvals and explainable duration calculated from recipient issue date.
        </p>
      </div>

      {/* Person-wise Summary */}
      <Card>
        <CardHeader
          title="Person-wise Pending Summary"
          subtitle="Click any recipient to filter the pending AR requests table below"
          action={
            selectedPerson && (
              <Button variant="ghost" size="sm" onClick={() => setSelectedPerson("")}>
                Clear Person Filter
              </Button>
            )
          }
        />
        {summaryQuery.isLoading && <LoadingState />}
        {summaryQuery.error && <ErrorBanner message={extractApiError(summaryQuery.error)} />}
        {summaryQuery.data && summaryQuery.data.length === 0 ? (
          <EmptyState
            title="No recipient workload data yet"
            description="Import AR records from Google Sheets to inspect person-wise pending counts and bottlenecks."
          />
        ) : (
          summaryQuery.data && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Pending ARs</th>
                    <th className="px-4 py-3">Completed</th>
                    <th className="px-4 py-3">Oldest Pending</th>
                    <th className="px-4 py-3">Avg Pending</th>
                    <th className="px-4 py-3">Roles</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-700/50">
                  {summaryQuery.data.map((person) => (
                    <tr
                      key={person.recipient_email}
                      onClick={() => {
                        setSelectedPerson(person.recipient_email);
                        setPage(1);
                      }}
                      className={`cursor-pointer transition-colors hover:bg-navy-800/70 ${
                        selectedPerson === person.recipient_email ? "bg-gold-500/10" : ""
                      }`}
                    >
                      <td className="px-4 py-3 font-medium text-gold-300">{person.recipient_email}</td>
                      <td className="px-4 py-3">
                        <Badge tone={person.pending_count > 0 ? "gold" : "slate"}>{person.pending_count}</Badge>
                      </td>
                      <td className="px-4 py-3 text-emerald-300">{person.completed_count}</td>
                      <td className="px-4 py-3 text-slate-300">
                        {formatDays(person.oldest_pending_days)}
                        {person.oldest_request_number ? ` (${person.oldest_request_number})` : ""}
                      </td>
                      <td className="px-4 py-3 text-slate-300">{formatDays(person.average_pending_days)}</td>
                      <td className="px-4 py-3 text-slate-400">
                        {Object.entries(person.role_distribution)
                          .map(([r, c]) => `${r} (${c})`)
                          .join(", ") || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </Card>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <Input
            placeholder="Filter by person email..."
            value={selectedPerson}
            onChange={(e) => {
              setSelectedPerson(e.target.value);
              setPage(1);
            }}
          />
          <Input
            placeholder="Filter by role..."
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
          />
          <Select
            value={branchId}
            onChange={(e) => {
              setBranchId(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Branches</option>
            {branchesQuery.data?.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </Select>
          <Input
            type="number"
            min="0"
            placeholder="Min days pending..."
            value={minDays}
            onChange={(e) => {
              setMinDays(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </Card>

      {/* Pending Requests Table */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Pending AR Actions"
          subtitle={selectedPerson ? `Filtered to ${selectedPerson}` : "All actionable pending items"}
        />
        {listQuery.isLoading && <LoadingState />}
        {listQuery.error && <ErrorBanner message={extractApiError(listQuery.error)} />}
        {listQuery.data && listQuery.data.items.length === 0 ? (
          <EmptyState
            title="No pending actions found"
            description="No actionable pending recipient rows match the selected filters."
          />
        ) : (
          listQuery.data && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-xs">
                <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">AR #</th>
                    <th className="px-4 py-3">Rev</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Requestor</th>
                    <th className="px-4 py-3">Recipient</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Issue Date</th>
                    <th className="px-4 py-3">Days Pending</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-700/50">
                  {listQuery.data.items.map((item, idx) => (
                    <tr key={`${item.ar_request_id}-${item.recipient_email}-${idx}`} className="hover:bg-navy-800/50">
                      <td className="px-4 py-3 font-semibold">
                        <Link to={`/ar-requests/${item.ar_request_id}`} className="text-gold-300 hover:underline">
                          {item.request_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{item.revision_number}</td>
                      <td className="px-4 py-3 text-slate-300">{item.branch_name ?? "Unmapped"}</td>
                      <td className="px-4 py-3 text-slate-400">{item.requestor_email}</td>
                      <td className="px-4 py-3 font-medium text-slate-200">{item.recipient_email}</td>
                      <td className="px-4 py-3 text-slate-400">{item.role ?? "—"}</td>
                      <td className="px-4 py-3 text-slate-400">{formatDate(item.issue_date)}</td>
                      <td className="px-4 py-3 font-semibold text-gold-300">{formatDays(item.days_pending)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusBadgeTone(item.recipient_status)}>
                          {item.recipient_status ?? item.workflow_state}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </Card>
    </div>
  );
}
