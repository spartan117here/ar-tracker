import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { KeyRound } from "lucide-react";
import { useAuth } from "@/app/providers/AuthProvider";
import { Badge, Button, Card, CardHeader, ErrorBanner, PasswordInput } from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";
import { arService } from "@/services/ar-service";

const passwordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required"),
    new_password: z.string().min(8, "New password must be at least 8 characters"),
    confirm_password: z.string().min(1, "Please confirm your new password"),
  })
  .refine((d) => d.new_password === d.confirm_password, {
    message: "Passwords do not match",
    path: ["confirm_password"],
  });

type PasswordForm = z.infer<typeof passwordSchema>;

export function SettingsPage() {
  const { user, refreshUser } = useAuth();
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const healthQuery = useQuery({
    queryKey: ["api-health"],
    queryFn: () => arService.health(),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });

  const onChangePassword = async (values: PasswordForm) => {
    setPwSuccess(null);
    setPwError(null);
    try {
      const res = await arService.changePassword(values.current_password, values.new_password);
      setPwSuccess(res.message);
      reset();
      await refreshUser();
    } catch (err) {
      setPwError(extractApiError(err));
    }
  };

  const h = healthQuery.data;

  return (
    <div className="space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-lg font-bold tracking-tight text-slate-100 sm:text-xl">Settings & Security</h1>
        <p className="mt-0.5 text-xs text-slate-400">
          Account permissions, password management, and system readiness.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:gap-6">
        <Card>
          <CardHeader title="Authenticated User Profile" />
          <dl className="divide-y divide-navy-700/60 px-4 sm:px-5 text-xs">
            <div className="flex justify-between gap-2 py-3">
              <dt className="text-slate-400">Name</dt>
              <dd className="font-medium text-slate-100">{user?.full_name}</dd>
            </div>
            <div className="flex justify-between gap-2 py-3">
              <dt className="text-slate-400">Username</dt>
              <dd className="font-mono text-slate-200">{user?.username}</dd>
            </div>
            <div className="flex justify-between gap-2 py-3">
              <dt className="text-slate-400">Email</dt>
              <dd className="truncate text-slate-200">{user?.email}</dd>
            </div>
            <div className="flex justify-between gap-2 py-3">
              <dt className="text-slate-400">Role</dt>
              <dd>
                <Badge tone="gold" className="capitalize">
                  {user?.role}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-3">
              <dt className="text-slate-400">Branch Scope</dt>
              <dd className="text-slate-200">
                {user?.can_view_all_branches ? "All 11 branches" : user?.branch_name ?? "Restricted"}
              </dd>
            </div>
            <div className="flex justify-between gap-2 py-3">
              <dt className="text-slate-400">Sync Administration</dt>
              <dd className="text-slate-200">{user?.can_manage_sync ? "Authorized" : "Read-only"}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <CardHeader
            title="Change Password"
            subtitle="Uses Argon2id hashing; never logged or exposed"
            action={<KeyRound className="h-4 w-4 text-gold-400" />}
          />
          <form onSubmit={handleSubmit(onChangePassword)} className="space-y-3.5 p-4 sm:p-5">
            {pwError && <ErrorBanner message={pwError} />}
            {pwSuccess && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                {pwSuccess}
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Current Password</label>
              <PasswordInput autoComplete="current-password" {...register("current_password")} />
              {errors.current_password && (
                <p className="mt-1 text-xs text-rose-400">{errors.current_password.message}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">New Password (min 8 chars)</label>
              <PasswordInput autoComplete="new-password" {...register("new_password")} />
              {errors.new_password && (
                <p className="mt-1 text-xs text-rose-400">{errors.new_password.message}</p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Confirm New Password</label>
              <PasswordInput autoComplete="new-password" {...register("confirm_password")} />
              {errors.confirm_password && (
                <p className="mt-1 text-xs text-rose-400">{errors.confirm_password.message}</p>
              )}
            </div>
            <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Updating..." : "Update Password"}
            </Button>
          </form>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Backend Health & Strategy" />
          <dl className="grid grid-cols-1 divide-y divide-navy-700/60 px-4 text-xs sm:grid-cols-2 sm:divide-y-0 sm:gap-x-8 sm:px-5 sm:py-2">
            <div className="flex justify-between py-2.5 sm:border-b sm:border-navy-700/60">
              <dt className="text-slate-400">API Version</dt>
              <dd className="font-mono text-slate-200">{h?.version ?? "—"}</dd>
            </div>
            <div className="flex justify-between py-2.5 sm:border-b sm:border-navy-700/60">
              <dt className="text-slate-400">Database Status</dt>
              <dd>
                <Badge tone={h?.database_connected ? "emerald" : "rose"}>
                  {h?.database_connected ? "Connected" : "Disconnected"}
                </Badge>
              </dd>
            </div>
            <div className="flex justify-between py-2.5 sm:border-b sm:border-navy-700/60">
              <dt className="text-slate-400">Workflow Strategy</dt>
              <dd className="font-mono text-gold-300">{h?.workflow_strategy ?? "—"}</dd>
            </div>
            <div className="flex justify-between py-2.5 sm:border-b sm:border-navy-700/60">
              <dt className="text-slate-400">Google Sheets API</dt>
              <dd>
                <Badge tone={h?.google_sheets_configured ? "emerald" : "amber"}>
                  {h?.google_sheets_configured ? "Configured" : "Awaiting credentials"}
                </Badge>
              </dd>
            </div>
          </dl>
        </Card>
      </div>
    </div>
  );
}
