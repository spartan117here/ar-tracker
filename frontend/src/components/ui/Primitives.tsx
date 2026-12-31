import { forwardRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { AlertCircle, Eye, EyeOff, Inbox, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "rounded-xl border border-navy-700/80 bg-navy-850/90 shadow-sm backdrop-blur-sm min-w-0",
        className
      )}
    >
      {children}
    </div>
  );
}

export function CardHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-navy-700/70 px-4 py-3.5 sm:px-5 sm:py-4">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold tracking-wide text-slate-100">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-slate-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Badge({
  children,
  tone = "slate",
  className,
}: {
  children: ReactNode;
  tone?: "gold" | "emerald" | "rose" | "slate" | "amber";
  className?: string;
}) {
  const styles = {
    gold: "border-gold-500/40 bg-gold-500/15 text-gold-300",
    emerald: "border-emerald-500/40 bg-emerald-500/10 text-emerald-300",
    rose: "border-rose-500/40 bg-rose-500/10 text-rose-300",
    amber: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    slate: "border-slate-600/50 bg-slate-700/30 text-slate-300",
  }[tone];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap",
        styles,
        className
      )}
    >
      {children}
    </span>
  );
}

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md";
}) {
  const variants = {
    primary: "bg-gold-500 text-navy-950 hover:bg-gold-400 active:bg-gold-600 font-semibold border border-gold-400/50",
    secondary: "bg-navy-800 text-slate-200 hover:bg-navy-700 active:bg-navy-600 border border-navy-600",
    ghost: "bg-transparent text-slate-300 hover:bg-navy-800 hover:text-slate-100 border border-transparent",
    danger: "bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 border border-rose-500/40",
  }[variant];
  const sizes = {
    sm: "min-h-[40px] px-3 py-2 text-xs",
    md: "min-h-[44px] px-4 py-2.5 text-sm",
  }[size];
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
        variants,
        sizes,
        className
      )}
      {...props}
    />
  );
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, ...props }, ref) {
    return (
      <input
        ref={ref}
        className={cn(
          "min-h-[44px] w-full rounded-lg border border-navy-600 bg-navy-900 px-3 py-2.5 text-base sm:text-sm text-slate-100 placeholder:text-slate-500 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500/40",
          className
        )}
        {...props}
      />
    );
  }
);

export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type">>(
  function PasswordInput({ className, ...props }, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <div className="relative">
        <Input
          ref={ref}
          type={visible ? "text" : "password"}
          className={cn("pr-12", className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-slate-400 transition-colors hover:text-gold-300 focus:outline-none"
        >
          {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    );
  }
);

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        "min-h-[44px] w-full rounded-lg border border-navy-600 bg-navy-900 px-3 py-2.5 text-base sm:text-sm text-slate-100 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500/40",
        className
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function KpiCard({
  label,
  value,
  sublabel,
  icon,
  accent = false,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: ReactNode;
  accent?: boolean;
}) {
  return (
    <Card className={cn("p-4 sm:p-5", accent && "border-gold-500/40")}>
      <div className="flex items-start justify-between gap-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wider text-slate-400">{label}</p>
          <p className={cn("mt-1.5 text-2xl font-bold tracking-tight sm:text-3xl", accent ? "text-gold-300" : "text-slate-100")}>
            {value}
          </p>
          {sublabel && <p className="mt-1 text-xs text-slate-400 line-clamp-1">{sublabel}</p>}
        </div>
        <div className={cn("shrink-0 rounded-lg p-2", accent ? "bg-gold-500/15 text-gold-400" : "bg-navy-800 text-slate-400")}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

export function SkeletonCard() {
  return (
    <Card className="p-4 sm:p-5 animate-pulse">
      <div className="h-3 w-24 rounded bg-navy-700" />
      <div className="mt-3 h-7 w-16 rounded bg-navy-700" />
      <div className="mt-2 h-2.5 w-32 rounded bg-navy-800" />
    </Card>
  );
}

export function LoadingState({ label = "Loading live data..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2.5 py-12 text-sm text-slate-400">
      <Loader2 className="h-4 w-4 animate-spin text-gold-400" />
      <span>{label}</span>
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
      <span className="break-words">{message}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-12 text-center sm:py-16">
      <div className="mb-3 rounded-xl border border-navy-700 bg-navy-800/80 p-3 text-gold-400">
        <Inbox className="h-6 w-6" />
      </div>
      <h3 className="text-sm font-semibold text-slate-100">{title}</h3>
      <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
