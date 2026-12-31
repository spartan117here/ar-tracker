import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/app/providers/AuthProvider";
import { Button, Card, ErrorBanner, Input, PasswordInput } from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";

const loginSchema = z.object({
  username: z.string().min(1, "Username or email is required"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      await login(values.username, values.password);
    } catch (err) {
      setServerError(extractApiError(err));
    }
  };

  return (
    <div className="flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-navy-950 px-4 py-8">
      <div className="w-full max-w-sm sm:max-w-md">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-xl border border-gold-500/60 bg-navy-900 text-base font-bold text-gold-400">
            AR
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">PSM AR Tracker</h1>
          <p className="mt-1 text-sm text-slate-400">Executive Approval Workflow Monitor</p>
        </div>

        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 shrink-0 text-gold-400" />
            <span>Authenticated executive access</span>
          </div>

          {serverError && (
            <div className="mb-4">
              <ErrorBanner message={serverError} />
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label htmlFor="login-username" className="mb-1.5 block text-xs font-medium text-slate-300">
                Username or Email
              </label>
              <Input
                id="login-username"
                type="text"
                autoComplete="username"
                placeholder="Enter username or email"
                {...register("username")}
              />
              {errors.username && <p className="mt-1 text-xs text-rose-400">{errors.username.message}</p>}
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-slate-300">
                Password
              </label>
              <PasswordInput
                id="login-password"
                autoComplete="current-password"
                placeholder="Enter your password"
                {...register("password")}
              />
              {errors.password && <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>}
            </div>

            <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </Card>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-slate-500">
          PostgreSQL-backed monitoring · Google Sheets remains source of truth
        </p>
      </div>
    </div>
  );
}
