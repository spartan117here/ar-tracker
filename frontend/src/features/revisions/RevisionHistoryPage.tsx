import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Search } from "lucide-react";
import {
  Badge,
  Card,
  CardHeader,
  EmptyState,
  ErrorBanner,
  Input,
  LoadingState,
} from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { formatDateTime, statusBadgeTone } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function RevisionHistoryPage() {
  const [search, setSearch] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["ar-revisions-list", search],
    queryFn: () =>
      arService.listRequests({
        page: 1,
        page_size: 50,
        request_number: search || undefined,
        sort_by: "revision_number",
        sort_dir: "desc",
      }),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-100">Revision History</h1>
        <p className="mt-1 text-xs text-slate-400">
          Inspect historical revisions preserved across Google Form updates.
        </p>
      </div>

      <Card className="p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <Input
            placeholder="Filter by AR request number..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </Card>

      {isLoading && <LoadingState />}
      {error && <ErrorBanner message={extractApiError(error)} />}

      {data && (
        <Card className="overflow-hidden">
          <CardHeader title="Tracked Revisions" subtitle="Open any row to view its full lineage graph" />
          {data.items.length === 0 ? (
            <EmptyState
              title="No revision records found"
              description="Once AR requests and revisions are synchronized, every revision will be preserved here."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">AR #</th>
                    <th className="px-4 py-3">Revision</th>
                    <th className="px-4 py-3">Response ID</th>
                    <th className="px-4 py-3">Overall Status</th>
                    <th className="px-4 py-3">Requestor</th>
                    <th className="px-4 py-3">Last Updated</th>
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
                      <td className="px-4 py-3">
                        <Badge tone={item.revision_number > 0 ? "gold" : "slate"}>
                          Rev {item.revision_number}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-slate-400">{item.response_id}</td>
                      <td className="px-4 py-3">
                        <Badge tone={statusBadgeTone(item.overall_status)}>{item.overall_status}</Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-300">{item.requestor_email}</td>
                      <td className="px-4 py-3 text-slate-400">{formatDateTime(item.updated_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
