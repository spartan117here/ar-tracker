import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import {
  Building2,
  Clock,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "@/app/providers/AuthProvider";
import { Badge, Button } from "@/components/ui/Primitives";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { to: "/", label: "Overview", icon: LayoutDashboard, end: true },
  { to: "/ar-requests", label: "All AR Requests", icon: FileText },
  { to: "/pending", label: "Pending Tracker", icon: Clock },
  { to: "/recipients", label: "Recipient Analytics", icon: Users },
  { to: "/branches", label: "Branch Analytics", icon: Building2 },
  { to: "/revisions", label: "Revision History", icon: GitBranch },
  { to: "/sync", label: "Sync Status", icon: RefreshCw },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex min-h-screen bg-navy-900 text-slate-100">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-navy-700/80 bg-navy-950 transition-transform lg:static lg:translate-x-0",
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-navy-700/80 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-gold-500/60 bg-navy-900 text-xs font-bold text-gold-400">
              AR
            </div>
            <div>
              <p className="text-sm font-semibold tracking-tight text-slate-100">PSM AR Tracker</p>
              <p className="text-[10px] uppercase tracking-widest text-gold-400/90">Workflow Monitor</p>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-navy-800 hover:text-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-gold-500/15 text-gold-300 border border-gold-500/30"
                    : "text-slate-400 border border-transparent hover:bg-navy-850 hover:text-slate-100"
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-navy-700/80 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-200">{user?.full_name}</p>
              <p className="truncate text-[11px] text-slate-400">{user?.email}</p>
            </div>
            <Badge tone="gold" className="capitalize">
              {user?.role}
            </Badge>
          </div>
          <Button variant="secondary" size="sm" className="w-full" onClick={logout}>
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-navy-700/80 bg-navy-900/90 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="rounded-md p-2 text-slate-400 hover:bg-navy-800 hover:text-slate-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="text-xs text-slate-400">
              Executive Approval Monitoring · <span className="text-slate-200">Live PostgreSQL API</span>
            </div>
          </div>
          <div className="hidden items-center gap-2 sm:flex">
            <Badge tone="slate">Source of truth: Google Sheets (read-only)</Badge>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
