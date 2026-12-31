import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "@/app/providers/AuthProvider";
import { Button, Card, ErrorBanner, Input } from "@/components/ui/Primitives";
import { extractApiError } from "@/lib/api-client";

const loginSchema = z.object({
  email: z.string().email("Enter a valid email address"),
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
      await login(values.email, values.password);
    } catch (err) {
      setServerError(extractApiError(err));
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 p-4">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-gold-500/60 bg-navy-900 text-base font-bold text-gold-400">
            AR
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-100">PSM AR Tracker</h1>
          <p className="mt-1 text-sm text-slate-400">Executive Approval Request Workflow Monitor</p>
        </div>

        <Card className="p-6">
          <div className="mb-5 flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-gold-400" />
            <span>Authenticated access required</span>
          </div>

          {serverError && (
            <div className="mb-4">
              <ErrorBanner message={serverError} />
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Work Email</label>
              <Input type="email" placeholder="agm@pothysswarnamahal.com" {...register("email")} />
              {errors.email && <p className="mt-1 text-xs text-rose-400">{errors.email.message}</p>}
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
              <Input type="password" placeholder="Enter your password" {...register("password")} />
              {errors.password && <p className="mt-1 text-xs text-rose-400">{errors.password.message}</p>}
            </div>

            <Button type="submit" variant="primary" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? "Signing in..." : "Sign In"}
            </Button>
          </form>
        </Card>

        <p className="mt-6 text-center text-[11px] text-slate-500">
          PostgreSQL-backed monitoring platform · Google Sheets remains source of truth
        </p>
      </div>
    </div>
  );
}
