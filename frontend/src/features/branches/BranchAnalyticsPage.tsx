import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useAuth } from "@/app/providers/AuthProvider";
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
import { formatHours } from "@/lib/utils";
import { arService } from "@/services/ar-service";

export function BranchAnalyticsPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newCity, setNewCity] = useState("");
  const [mapBranchId, setMapBranchId] = useState("");
  const [mapEmail, setMapEmail] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const analyticsQuery = useQuery({
    queryKey: ["branch-analytics"],
    queryFn: () => arService.getBranchAnalytics(),
  });
  const branchesQuery = useQuery({
    queryKey: ["branches"],
    queryFn: () => arService.listBranches(),
  });
  const mappingsQuery = useQuery({
    queryKey: ["branch-mappings"],
    queryFn: () => arService.listBranchMappings(),
    enabled: Boolean(user?.can_manage_sync),
  });

  const createBranchMut = useMutation({
    mutationFn: () => arService.createBranch({ code: newCode, name: newName, city: newCity || undefined }),
    onSuccess: () => {
      setErr(null);
      setMsg("Branch created.");
      setNewCode("");
      setNewName("");
      setNewCity("");
      queryClient.invalidateQueries({ queryKey: ["branches"] });
      queryClient.invalidateQueries({ queryKey: ["branch-analytics"] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const mapMut = useMutation({
    mutationFn: () =>
      arService.upsertBranchMapping({
        branch_id: mapBranchId,
        requestor_email: mapEmail,
        is_verified: true,
      }),
    onSuccess: () => {
      setErr(null);
      setMsg("Verified requestor-to-branch mapping saved.");
      setMapEmail("");
      queryClient.invalidateQueries({ queryKey: ["branch-mappings"] });
      queryClient.invalidateQueries({ queryKey: ["branch-analytics"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
    },
    onError: (e) => setErr(extractApiError(e)),
  });

  const onAddBranch = (e: FormEvent) => {
    e.preventDefault();
    if (!newCode.trim() || !newName.trim()) return;
    createBranchMut.mutate();
  };

  const onAddMapping = (e: FormEvent) => {
    e.preventDefault();
    if (!mapBranchId || !mapEmail.trim()) return;
    mapMut.mutate();
  };

  const data = analyticsQuery.data;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">Branch Analytics</h1>
        <p className="mt-0.5 text-xs text-slate-400">
          Verified branch-to-requestor email mapping. Unmapped requests are shown explicitly.
        </p>
      </div>

      {analyticsQuery.isLoading && <LoadingState />}
      {analyticsQuery.error && <ErrorBanner message={extractApiError(analyticsQuery.error)} />}

      {data && data.length === 0 ? (
        <Card>
          <EmptyState
            title="No branches configured or ARs imported yet"
            description="Add verified branches and requestor mappings below once confirmed."
          />
        </Card>
      ) : (
        data && (
          <>
            <Card>
              <CardHeader title="Requests by Branch" subtitle="Total vs Completed" />
              <div className="h-60 p-3 sm:h-72 sm:p-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data}>
                    <XAxis dataKey="branch_name" stroke="#94a3b8" fontSize={10} interval={0} angle={-15} textAnchor="end" height={44} />
                    <YAxis stroke="#94a3b8" fontSize={10} allowDecimals={false} width={32} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "1px solid #1e2a45",
                        borderRadius: "8px",
                        color: "#f1f5f9",
                      }}
                    />
                    <Bar dataKey="total_requests" name="Total" fill="#c9a24b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="completed_count" name="Completed" fill="#10b981" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="overflow-hidden">
              <CardHeader title="Branch Summary" />
              <div className="divide-y divide-navy-700/60 md:hidden">
                {data.map((b) => (
                  <div key={b.branch_code} className="p-4 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">{b.branch_name}</span>
                      <Badge tone={b.pending_recipient_actions > 0 ? "gold" : "slate"}>
                        {b.pending_recipient_actions} pending
                      </Badge>
                    </div>
                    <p className="text-slate-400">
                      Total {b.total_requests} · Done {b.completed_count} · Open {b.in_progress_count} · Cancel{" "}
                      {b.cancelled_count}
                    </p>
                  </div>
                ))}
              </div>
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full min-w-[760px] text-left text-xs">
                  <thead className="border-b border-navy-700 bg-navy-900/60 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Code</th>
                      <th className="px-4 py-3">Branch</th>
                      <th className="px-4 py-3">Total</th>
                      <th className="px-4 py-3">Completed</th>
                      <th className="px-4 py-3">In Progress</th>
                      <th className="px-4 py-3">Cancelled</th>
                      <th className="px-4 py-3">Pending Actions</th>
                      <th className="px-4 py-3">Avg Completion</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-700/50">
                    {data.map((b) => (
                      <tr key={b.branch_code} className="hover:bg-navy-800/50">
                        <td className="px-4 py-3 font-mono text-slate-400">{b.branch_code}</td>
                        <td className="px-4 py-3 font-medium text-slate-100">{b.branch_name}</td>
                        <td className="px-4 py-3 text-slate-200">{b.total_requests}</td>
                        <td className="px-4 py-3 text-emerald-300">{b.completed_count}</td>
                        <td className="px-4 py-3 text-gold-300">{b.in_progress_count}</td>
                        <td className="px-4 py-3 text-rose-300">{b.cancelled_count}</td>
                        <td className="px-4 py-3">
                          <Badge tone={b.pending_recipient_actions > 0 ? "gold" : "slate"}>
                            {b.pending_recipient_actions}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-slate-300">{formatHours(b.average_completion_hours)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          </>
        )
      )}

      {user?.can_manage_sync && (
        <Card>
          <CardHeader
            title="Admin: Manage Verified Branch Mappings"
            subtitle="Only add confirmed branch names and requestor emails"
          />
          <div className="space-y-5 p-4 sm:p-5">
            {err && <ErrorBanner message={err} />}
            {msg && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {msg}
              </div>
            )}

            <form onSubmit={onAddBranch} className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
              <Input placeholder="Code (e.g. CHN)" value={newCode} onChange={(e) => setNewCode(e.target.value)} />
              <Input placeholder="Branch Name" value={newName} onChange={(e) => setNewName(e.target.value)} />
              <Input placeholder="City (optional)" value={newCity} onChange={(e) => setNewCity(e.target.value)} />
              <Button type="submit" variant="secondary" disabled={createBranchMut.isPending}>
                Add Branch
              </Button>
            </form>

            <form onSubmit={onAddMapping} className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Select value={mapBranchId} onChange={(e) => setMapBranchId(e.target.value)}>
                <option value="">Select verified branch...</option>
                {branchesQuery.data?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name} ({b.code})
                  </option>
                ))}
              </Select>
              <Input
                type="email"
                placeholder="requestor@domain.com"
                value={mapEmail}
                onChange={(e) => setMapEmail(e.target.value)}
              />
              <Button type="submit" variant="primary" disabled={mapMut.isPending}>
                Save Verified Mapping
              </Button>
            </form>

            {mappingsQuery.data && mappingsQuery.data.length > 0 && (
              <div className="divide-y divide-navy-700/60 rounded-lg border border-navy-700/70">
                {mappingsQuery.data.map((m) => (
                  <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs">
                    <span className="text-slate-200">{m.requestor_email}</span>
                    <div className="flex items-center gap-2">
                      <Badge tone="gold">{m.branch_name}</Badge>
                      <Badge tone={m.is_verified ? "emerald" : "amber"}>
                        {m.is_verified ? "Verified" : "Pending"}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}
