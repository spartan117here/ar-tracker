import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/app/providers/AuthProvider";
import { Badge, Card, CardHeader } from "@/components/ui/Primitives";
import { arService } from "@/services/ar-service";

export function SettingsPage() {
  const { user } = useAuth();
  const healthQuery = useQuery({
    queryKey: ["api-health"],
    queryFn: () => arService.health(),
  });

  const h = healthQuery.data;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-100">Settings & Environment</h1>
        <p className="mt-1 text-xs text-slate-400">
          Account permissions, workflow interpretation strategy, and integration readiness.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Authenticated User Profile" />
          <dl className="divide-y divide-navy-700/60 px-5 text-xs">
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Name</dt>
              <dd className="font-medium text-slate-100">{user?.full_name}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Email</dt>
              <dd className="text-slate-200">{user?.email}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Role</dt>
              <dd>
                <Badge tone="gold" className="capitalize">
                  {user?.role}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Branch Scope</dt>
              <dd className="text-slate-200">
                {user?.can_view_all_branches ? "All 11 branches" : user?.branch_name ?? "Restricted"}
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Private Messages Access</dt>
              <dd className="text-slate-200">{user?.can_view_private_messages ? "Authorized" : "Restricted"}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Sync Administration</dt>
              <dd className="text-slate-200">{user?.can_manage_sync ? "Authorized" : "Read-only"}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Backend Health & Strategy" />
          <dl className="divide-y divide-navy-700/60 px-5 text-xs">
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">API Version</dt>
              <dd className="font-mono text-slate-200">{h?.version ?? "—"}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Environment</dt>
              <dd className="text-slate-200">{h?.environment ?? "—"}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Database Status</dt>
              <dd>
                <Badge tone={h?.database_connected ? "emerald" : "rose"}>
                  {h?.database_connected ? "Connected" : "Disconnected"}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Workflow Strategy</dt>
              <dd className="font-mono text-gold-300">{h?.workflow_strategy ?? "—"}</dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Google Sheets API</dt>
              <dd>
                <Badge tone={h?.google_sheets_configured ? "emerald" : "amber"}>
                  {h?.google_sheets_configured ? "Configured" : "Awaiting credentials"}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between py-3">
              <dt className="text-slate-400">Apps Script Webhook</dt>
              <dd>
                <Badge tone={h?.webhook_enabled ? "emerald" : "slate"}>
                  {h?.webhook_enabled ? "Enabled" : "Disabled"}
                </Badge>
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
