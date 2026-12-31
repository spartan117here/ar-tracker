import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingState,
  Select,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatDate, formatDateTime, formatDays, statusBadgeTone } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function ARRequestsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [overallStatus, setOverallStatus] = useState("");
  const [branchId, setBranchId] = useState("");
  const [recipient, setRecipient] = useState("");
  const [role, setRole] = useState("");

  const branchesQuery = useQuery({
    queryKey: ["branches"],
    queryFn: () => arService.listBranches(),
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["ar-requests", page, search, overallStatus, branchId, recipient, role],
    queryFn: () =>
      arService.listRequests({
        page,
        page_size: 25,
        search: search || undefined,
        overall_status: overallStatus || undefined,
        branch_id: branchId || undefined,
        recipient: recipient || undefined,
        role: role || undefined,
      }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-100">All AR Requests</h1>
        <p className="mt-1 text-xs text-slate-400">
          Server-side searchable and paginated registry across all revisions.
        </p>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          <div className="relative xl:col-span-2">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <Input
              placeholder="Search AR #, requestor, or response ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="pl-9"
            />
          </div>
          <Select
            value={overallStatus}
            onChange={(e) => {
              setOverallStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
            <option value="Cancelled">Cancelled</option>
          </Select>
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
            placeholder="Filter by recipient email..."
            value={recipient}
            onChange={(e) => {
              setRecipient(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <Input
            placeholder="Filter by role (e.g. Needs to Recommend)"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
            className="max-w-xs"
          />
          {(search || overallStatus || branchId || recipient || role) && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearch("");
                setOverallStatus("");
                setBranchId("");
                setRecipient("");
                setRole("");
                setPage(1);
              }}
            >
              Clear Filters
            </Button>
          )}
        </div>
      </Card>

      {isLoading && <LoadingState />}
      {error && <ErrorBanner message={extractApiError(error)} />}

      {data && (
        <Card className="overflow-hidden">
          {data.items.length === 0 ? (
            <EmptyState
              title="No matching AR requests"
              description="No records matched your current filters, or no Google Sheet data has been imported yet."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[1000px] text-left text-xs">
                <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">AR #</th>
                    <th className="px-4 py-3">Rev</th>
                    <th className="px-4 py-3">Branch</th>
                    <th className="px-4 py-3">Requestor</th>
                    <th className="px-4 py-3">Submitted</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Recipients</th>
                    <th className="px-4 py-3">Pending With</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Pending</th>
                    <th className="px-4 py-3">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-700/50">
                  {data.items.map((item) => (
                    <tr key={item.id} className="hover:bg-navy-800/50">
                      <td className="px-4 py-3 font-semibold">
                        <Link to={`/ar-requests/${item.id}`} className="text-gold-300 hover:underline">
                          {item.request_number}
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{item.revision_number}</td>
                      <td className="px-4 py-3 text-slate-300">{item.branch_name ?? "Unmapped"}</td>
                      <td className="px-4 py-3 text-slate-300">{item.requestor_email}</td>
                      <td className="px-4 py-3 text-slate-400">{formatDate(item.submitted_at)}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusBadgeTone(item.overall_status)}>{item.overall_status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{item.total_recipients ?? "—"}</td>
                      <td className="max-w-[200px] truncate px-4 py-3 text-slate-200">
                        {item.current_pending_recipients.length
                          ? item.current_pending_recipients.join(", ")
                          : "—"}
                      </td>
                      <td className="max-w-[180px] truncate px-4 py-3 text-slate-400">
                        {item.current_pending_roles.length ? item.current_pending_roles.join(", ") : "—"}
                      </td>
                      <td className="px-4 py-3 font-medium text-gold-300">
                        {formatDays(item.max_pending_days)}
                      </td>
                      <td className="px-4 py-3 text-slate-400">{formatDateTime(item.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.meta.total > 0 && (
            <div className="flex items-center justify-between border-t border-navy-700/70 px-4 py-3 text-xs text-slate-400">
              <span>
                Page {data.meta.page} of {data.meta.total_pages || 1} ({data.meta.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Prev
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= data.meta.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
