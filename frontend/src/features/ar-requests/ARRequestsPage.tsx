import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, Filter, Search } from "lucide-react";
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
import { useDebounce } from "@/hooks/useDebounce";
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
  const [filtersOpen, setFiltersOpen] = useState(false);

  const debouncedSearch = useDebounce(search, 350);
  const debouncedRecipient = useDebounce(recipient, 350);
  const debouncedRole = useDebounce(role, 350);

  const branchesQuery = useQuery({
    queryKey: ["branches"],
    queryFn: () => arService.listBranches(),
  });

  const { data, isLoading, error } = useQuery({
    queryKey: ["ar-requests", page, debouncedSearch, overallStatus, branchId, debouncedRecipient, debouncedRole],
    queryFn: () =>
      arService.listRequests({
        page,
        page_size: 25,
        search: debouncedSearch || undefined,
        overall_status: overallStatus || undefined,
        branch_id: branchId || undefined,
        recipient: debouncedRecipient || undefined,
        role: debouncedRole || undefined,
      }),
  });

  const hasFilters = Boolean(search || overallStatus || branchId || recipient || role);

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">All AR Requests</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Server-side paginated registry across all branches.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setFiltersOpen((o) => !o)}
          className="md:hidden"
        >
          <Filter className="h-3.5 w-3.5" />
          Filters
        </Button>
      </div>

      {/* Search + Collapsible Mobile Filters */}
      <Card className="p-3.5 sm:p-4 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-500" />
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
        <div className={`${filtersOpen ? "grid" : "hidden"} grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid md:grid-cols-4`}>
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
            placeholder="Recipient email..."
            value={recipient}
            onChange={(e) => {
              setRecipient(e.target.value);
              setPage(1);
            }}
          />
          <Input
            placeholder="Role (e.g. Recommend)"
            value={role}
            onChange={(e) => {
              setRole(e.target.value);
              setPage(1);
            }}
          />
        </div>
        {hasFilters && (
          <div className="flex justify-end">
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
          </div>
        )}
      </Card>

      {isLoading && <LoadingState />}
      {error && <ErrorBanner message={extractApiError(error)} />}

      {data && (
        <>
          {data.items.length === 0 ? (
            <Card>
              <EmptyState
                title="No matching AR requests"
                description="No records matched your current filters, or no Google Sheet data has been imported yet."
              />
            </Card>
          ) : (
            <>
              {/* Mobile Card List */}
              <div className="space-y-3 md:hidden">
                {data.items.map((item) => (
                  <Link key={item.id} to={`/ar-requests/${item.id}`} className="block">
                    <Card className="p-4 active:bg-navy-800/80 transition-colors">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-gold-300">{item.request_number}</span>
                            <span className="text-[11px] text-slate-500">Rev {item.revision_number}</span>
                          </div>
                          {item.branch_name && (
                            <p className="mt-0.5 text-xs text-slate-300">{item.branch_name}</p>
                          )}
                        </div>
                        <Badge tone={statusBadgeTone(item.overall_status)}>{item.overall_status}</Badge>
                      </div>
                      <p className="mt-2 truncate text-xs text-slate-400">From: {item.requestor_email}</p>
                      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-navy-700/60 pt-2.5 text-xs">
                        <span className="truncate text-slate-200">
                          {item.current_pending_recipients.length
                            ? item.current_pending_recipients.join(", ")
                            : "No pending recipient"}
                        </span>
                        <span className="shrink-0 font-semibold text-gold-300">
                          {formatDays(item.max_pending_days)}
                        </span>
                      </div>
                    </Card>
                  </Link>
                ))}
              </div>

              {/* Desktop Table */}
              <Card className="hidden overflow-hidden md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[960px] text-left text-xs">
                    <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">AR #</th>
                        <th className="px-4 py-3">Rev</th>
                        <th className="px-4 py-3">Branch</th>
                        <th className="px-4 py-3">Requestor</th>
                        <th className="px-4 py-3">Submitted</th>
                        <th className="px-4 py-3">Status</th>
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
                          <td className="px-4 py-3 text-slate-300">{item.branch_name ?? "—"}</td>
                          <td className="px-4 py-3 text-slate-300">{item.requestor_email}</td>
                          <td className="px-4 py-3 text-slate-400">{formatDate(item.submitted_at)}</td>
                          <td className="px-4 py-3">
                            <Badge tone={statusBadgeTone(item.overall_status)}>{item.overall_status}</Badge>
                          </td>
                          <td className="max-w-[200px] truncate px-4 py-3 text-slate-200">
                            {item.current_pending_recipients.length
                              ? item.current_pending_recipients.join(", ")
                              : "—"}
                          </td>
                          <td className="max-w-[160px] truncate px-4 py-3 text-slate-400">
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
              </Card>
            </>
          )}

          {data.meta.total > 0 && (
            <Card className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs text-slate-400">
              <span>
                Page {data.meta.page} / {data.meta.total_pages || 1} ({data.meta.total})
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
            </Card>
          )}
        </>
      )}
    </div>
  );
}
