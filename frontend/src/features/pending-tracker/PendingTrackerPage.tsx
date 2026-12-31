import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ChevronRight, Filter, X } from "lucide-react";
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
import { useDebounce } from "@/hooks/useDebounce";
import { extractApiError } from "@/lib/api-client";
import { formatDate, formatDays, statusBadgeTone } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function PendingTrackerPage() {
  const [selectedPerson, setSelectedPerson] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [branchId, setBranchId] = useState("");
  const [minDays, setMinDays] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const listSectionRef = useRef<HTMLDivElement>(null);

  const debouncedPerson = useDebounce(selectedPerson, 300);
  const debouncedRole = useDebounce(roleFilter, 300);

  const branchesQuery = useQuery({
    queryKey: ["branches"],
    queryFn: () => arService.listBranches(),
  });

  const summaryQuery = useQuery({
    queryKey: ["pending-recipients", branchId],
    queryFn: () => arService.listPendingByRecipient({ branch_id: branchId || undefined }),
  });

  const listQuery = useQuery({
    queryKey: ["pending-list", debouncedPerson, debouncedRole, branchId, minDays],
    queryFn: () =>
      arService.listPending({
        page: 1,
        page_size: 50,
        person: debouncedPerson || undefined,
        role: debouncedRole || undefined,
        branch_id: branchId || undefined,
        min_days_pending: minDays ? Number(minDays) : undefined,
      }),
  });

  const activeFilterCount = [selectedPerson, roleFilter, branchId, minDays].filter(Boolean).length;

  const clearFilters = () => {
    setSelectedPerson("");
    setRoleFilter("");
    setBranchId("");
    setMinDays("");
  };

  const handleSelectPerson = (email: string) => {
    setSelectedPerson(email);
    window.setTimeout(() => {
      listSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">Pending Tracker</h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Who still needs to respond and how long it has been pending.
          </p>
        </div>
        <Button
          variant={filtersOpen || activeFilterCount > 0 ? "primary" : "secondary"}
          size="sm"
          onClick={() => setFiltersOpen((o) => !o)}
          className="shrink-0 md:hidden"
        >
          <Filter className="h-3.5 w-3.5" />
          Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
        </Button>
      </div>

      {/* Filters — placed immediately below header so toggling on mobile is instantly visible */}
      <Card className={`${filtersOpen ? "block" : "hidden"} p-3.5 md:block md:p-4`}>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-4">
          <Input
            placeholder="Person email..."
            value={selectedPerson}
            onChange={(e) => setSelectedPerson(e.target.value)}
          />
          <Input
            placeholder="Role..."
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
          />
          <Select value={branchId} onChange={(e) => setBranchId(e.target.value)}>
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
            onChange={(e) => setMinDays(e.target.value)}
          />
        </div>
        {activeFilterCount > 0 && (
          <div className="mt-2.5 flex justify-end">
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              <X className="h-3.5 w-3.5" />
              Clear Filters ({activeFilterCount})
            </Button>
          </div>
        )}
      </Card>

      {/* Person-wise Pending Summary */}
      <Card>
        <CardHeader
          title="Person-wise Pending Summary"
          subtitle="Tap a person to filter their pending ARs"
          action={
            selectedPerson && (
              <Button variant="ghost" size="sm" onClick={() => setSelectedPerson("")}>
                Clear
              </Button>
            )
          }
        />
        {summaryQuery.isLoading && <LoadingState />}
        {summaryQuery.error && <ErrorBanner message={extractApiError(summaryQuery.error)} />}
        {summaryQuery.data && summaryQuery.data.length === 0 ? (
          <EmptyState
            title="No recipient workload data yet"
            description="Pending recipient counts will appear here once AR records are available."
          />
        ) : (
          summaryQuery.data && (
            <>
              <div className="divide-y divide-navy-700/60 md:hidden">
                {summaryQuery.data.map((p) => (
                  <button
                    key={p.recipient_email}
                    onClick={() => handleSelectPerson(p.recipient_email)}
                    className={`flex min-h-[58px] w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors active:bg-navy-800 ${
                      selectedPerson === p.recipient_email ? "bg-gold-500/10" : ""
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-gold-300">{p.recipient_email}</p>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Oldest: {formatDays(p.oldest_pending_days)} · Avg: {formatDays(p.average_pending_days)}
                      </p>
                    </div>
                    <Badge tone={p.pending_count > 0 ? "gold" : "slate"}>{p.pending_count}</Badge>
                  </button>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[740px] text-left text-xs">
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
                    {summaryQuery.data.map((p) => (
                      <tr
                        key={p.recipient_email}
                        onClick={() => handleSelectPerson(p.recipient_email)}
                        className={`cursor-pointer hover:bg-navy-800/70 ${
                          selectedPerson === p.recipient_email ? "bg-gold-500/10" : ""
                        }`}
                      >
                        <td className="px-4 py-3 font-medium text-gold-300">{p.recipient_email}</td>
                        <td className="px-4 py-3">
                          <Badge tone={p.pending_count > 0 ? "gold" : "slate"}>{p.pending_count}</Badge>
                        </td>
                        <td className="px-4 py-3 text-emerald-300">{p.completed_count}</td>
                        <td className="px-4 py-3 text-slate-300">{formatDays(p.oldest_pending_days)}</td>
                        <td className="px-4 py-3 text-slate-300">{formatDays(p.average_pending_days)}</td>
                        <td className="px-4 py-3 text-slate-400">
                          {Object.entries(p.role_distribution)
                            .map(([r, c]) => `${r} (${c})`)
                            .join(", ") || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )
        )}
      </Card>

      {/* Pending AR Cards (Mobile) / Table (Desktop) */}
      <div ref={listSectionRef} className="space-y-3 scroll-mt-16">
        {listQuery.isLoading && <LoadingState />}
        {listQuery.error && <ErrorBanner message={extractApiError(listQuery.error)} />}
        {listQuery.data && listQuery.data.items.length === 0 ? (
          <Card>
            <EmptyState
              title="No pending actions found"
              description="No actionable pending recipient rows match the selected filters."
            />
          </Card>
        ) : (
          listQuery.data && (
            <>
              <div className="space-y-3 md:hidden">
                {listQuery.data.items.map((item, idx) => (
                  <Link
                    key={`${item.ar_request_id}-${item.recipient_email}-${idx}`}
                    to={`/ar-requests/${item.ar_request_id}`}
                    className="block"
                  >
                    <Card className="p-4 active:bg-navy-800/80">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-bold text-gold-300">{item.request_number}</span>
                          {item.branch_name && (
                            <p className="text-xs text-slate-300">{item.branch_name}</p>
                          )}
                        </div>
                        <Badge tone="gold">{formatDays(item.days_pending)}</Badge>
                      </div>
                      <p className="mt-2 truncate text-xs text-slate-400">From: {item.requestor_email}</p>
                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-navy-700/60 pt-2">
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-100">{item.recipient_email}</p>
                          <p className="truncate text-[11px] text-slate-400">{item.role ?? "Role not specified"}</p>
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Badge tone={statusBadgeTone(item.overall_status)}>{item.overall_status}</Badge>
                          <ChevronRight className="h-4 w-4 text-slate-500" />
                        </div>
                      </div>
                    </Card>
                  </Link>
                ))}
              </div>

              <Card className="hidden overflow-hidden md:block">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[920px] text-left text-xs">
                    <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                      <tr>
                        <th className="px-4 py-3">AR #</th>
                        <th className="px-4 py-3">Branch</th>
                        <th className="px-4 py-3">Requestor</th>
                        <th className="px-4 py-3">Pending Person</th>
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
                          <td className="px-4 py-3 text-slate-300">{item.branch_name ?? "—"}</td>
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
              </Card>
            </>
          )
        )}
      </div>
    </div>
  );
}
