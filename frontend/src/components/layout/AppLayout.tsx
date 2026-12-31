import { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  AlertTriangle,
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
  { to: "/", label: "Overview", shortLabel: "Home", icon: LayoutDashboard, end: true },
  { to: "/ar-requests", label: "All AR Requests", shortLabel: "Requests", icon: FileText },
  { to: "/pending", label: "Pending Tracker", shortLabel: "Pending", icon: Clock },
  { to: "/recipients", label: "Recipient Analytics", shortLabel: "People", icon: Users },
  { to: "/branches", label: "Branch Analytics", shortLabel: "Branches", icon: Building2 },
  { to: "/revisions", label: "Revision History", shortLabel: "Revisions", icon: GitBranch },
  { to: "/sync", label: "Sync Status", shortLabel: "Sync", icon: RefreshCw },
  { to: "/settings", label: "Settings", shortLabel: "Settings", icon: Settings },
];

const BOTTOM_NAV = [
  NAV_ITEMS[0],
  NAV_ITEMS[2],
  NAV_ITEMS[1],
  NAV_ITEMS[4],
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-navy-900 text-slate-100">
      {/* Mobile drawer backdrop */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/65 backdrop-blur-xs lg:hidden"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      {/* Sidebar / Mobile Slide-Over Drawer */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[272px] max-w-[85vw] flex-col border-r border-navy-700/80 bg-navy-950 transition-transform duration-200 ease-out lg:static lg:w-64 lg:translate-x-0",
          drawerOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-navy-700/80 px-4 lg:h-16 lg:px-5">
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
            onClick={() => setDrawerOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:bg-navy-800 hover:text-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setDrawerOpen(false)}
              className={({ isActive }) =>
                cn(
                  "flex min-h-[44px] items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-gold-500/15 text-gold-300 border border-gold-500/30"
                    : "text-slate-400 border border-transparent hover:bg-navy-850 hover:text-slate-100"
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-navy-700/80 p-4 safe-pb">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-slate-200">{user?.full_name}</p>
              <p className="truncate text-[11px] text-slate-400">{user?.username || user?.email}</p>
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

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-navy-700/80 bg-navy-900/95 px-3 backdrop-blur-md sm:px-5 lg:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              onClick={() => setDrawerOpen(true)}
              aria-label="Open navigation menu"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-300 hover:bg-navy-800 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex min-w-0 items-center gap-2 lg:hidden">
              <span className="truncate text-sm font-semibold text-slate-100">PSM AR Tracker</span>
            </div>
            <div className="hidden text-xs text-slate-400 lg:block">
              Executive Approval Monitoring · <span className="text-slate-200">Live PostgreSQL API</span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Badge tone="slate" className="hidden sm:inline-flex">
              Google Sheets (read-only)
            </Badge>
            <Badge tone="gold" className="capitalize lg:hidden">
              {user?.role}
            </Badge>
          </div>
        </header>

        {user?.must_change_password && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200 lg:px-8">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>Initial password in use. Change your password before production use.</span>
            </div>
            <Link to="/settings" className="font-semibold text-gold-300 underline hover:text-gold-200">
              Change Password
            </Link>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-3.5 py-4 pb-24 sm:px-6 sm:py-6 lg:px-8 lg:pb-8">
          <Outlet />
        </main>
      </div>

      {/* Fixed Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-navy-700/90 bg-navy-950/95 backdrop-blur-md lg:hidden safe-pb"
      >
        <div className="grid grid-cols-5 items-center px-1 pt-1">
          {BOTTOM_NAV.map(({ to, shortLabel, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn(
                  "flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-medium transition-colors",
                  isActive ? "text-gold-300" : "text-slate-400 active:bg-navy-800"
                )
              }
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{shortLabel}</span>
            </NavLink>
          ))}
          <button
            onClick={() => setDrawerOpen(true)}
            className="flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1 text-[10px] font-medium text-slate-400 active:bg-navy-800"
          >
            <Menu className="h-4 w-4" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
