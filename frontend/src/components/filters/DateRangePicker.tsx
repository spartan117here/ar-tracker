import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface DateRangePickerProps {
  dateFrom: string;
  dateTo: string;
  onChange: (from: string, to: string) => void;
  className?: string;
}

interface Preset {
  label: string;
  getRange: () => { from: string; to: string };
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatShortDate(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: y === new Date().getFullYear() ? undefined : "numeric",
  });
}

const PRESETS: Preset[] = [
  {
    label: "All Time",
    getRange: () => ({ from: "", to: "" }),
  },
  {
    label: "Today",
    getRange: () => {
      const today = toIsoDate(new Date());
      return { from: today, to: today };
    },
  },
  {
    label: "Last 7 Days",
    getRange: () => {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 6);
      return { from: toIsoDate(start), to: toIsoDate(end) };
    },
  },
  {
    label: "Last 30 Days",
    getRange: () => {
      const end = new Date();
      const start = new Date();
      start.setDate(end.getDate() - 29);
      return { from: toIsoDate(start), to: toIsoDate(end) };
    },
  },
  {
    label: "This Month",
    getRange: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: toIsoDate(start), to: toIsoDate(now) };
    },
  },
  {
    label: "Last Month",
    getRange: () => {
      const now = new Date();
      const start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const end = new Date(now.getFullYear(), now.getMonth(), 0);
      return { from: toIsoDate(start), to: toIsoDate(end) };
    },
  },
];

export function DateRangePicker({ dateFrom, dateTo, onChange, className }: DateRangePickerProps) {
  const [open, setOpen] = useState(false);
  const [draftFrom, setDraftFrom] = useState(dateFrom);
  const [draftTo, setDraftTo] = useState(dateTo);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDraftFrom(dateFrom);
    setDraftTo(dateTo);
  }, [dateFrom, dateTo, open]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [open]);

  const activePresetLabel = useMemo(() => {
    for (const p of PRESETS) {
      const r = p.getRange();
      if (r.from === dateFrom && r.to === dateTo) return p.label;
    }
    return null;
  }, [dateFrom, dateTo]);

  const displayLabel = useMemo(() => {
    if (activePresetLabel) return activePresetLabel;
    if (dateFrom && dateTo) return `${formatShortDate(dateFrom)} – ${formatShortDate(dateTo)}`;
    if (dateFrom) return `From ${formatShortDate(dateFrom)}`;
    if (dateTo) return `Until ${formatShortDate(dateTo)}`;
    return "All Time";
  }, [activePresetLabel, dateFrom, dateTo]);

  const hasFilter = Boolean(dateFrom || dateTo);

  const applyPreset = (preset: Preset) => {
    const r = preset.getRange();
    onChange(r.from, r.to);
    setOpen(false);
  };

  const applyCustom = () => {
    if (draftFrom && draftTo && draftFrom > draftTo) {
      onChange(draftTo, draftFrom);
    } else {
      onChange(draftFrom, draftTo);
    }
    setOpen(false);
  };

  const clear = () => {
    setDraftFrom("");
    setDraftTo("");
    onChange("", "");
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={cn("relative w-full sm:w-auto", className)}>
      {/* Sleek Trigger Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={cn(
          "flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-all sm:min-w-[215px]",
          open
            ? "border-gold-500/80 bg-navy-800 text-slate-100 ring-2 ring-gold-500/20"
            : hasFilter
              ? "border-gold-500/45 bg-navy-850 text-gold-200 hover:border-gold-400/60"
              : "border-navy-700 bg-navy-850 text-slate-200 hover:border-navy-600 hover:bg-navy-800"
        )}
      >
        <span className="flex min-w-0 items-center gap-2.5">
          <Calendar className={cn("h-4 w-4 shrink-0", hasFilter || open ? "text-gold-400" : "text-slate-400")} />
          <span className="truncate">{displayLabel}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1">
          {hasFilter && (
            <span
              role="button"
              tabIndex={0}
              aria-label="Clear date filter"
              onClick={(e) => {
                e.stopPropagation();
                clear();
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.stopPropagation();
                  e.preventDefault();
                  clear();
                }
              }}
              className="rounded-md p-1 text-slate-400 transition-colors hover:bg-navy-700 hover:text-slate-100"
            >
              <X className="h-3.5 w-3.5" />
            </span>
          )}
          <ChevronDown
            className={cn("h-4 w-4 text-slate-400 transition-transform duration-150", open && "rotate-180")}
          />
        </span>
      </button>

      {/* Mobile Backdrop */}
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] sm:hidden"
          onClick={() => setOpen(false)}
        />
      )}

      {/* Responsive Bottom Sheet (Mobile) / Popover (Desktop) */}
      {open && (
        <div
          role="dialog"
          aria-label="Select date range"
          className={cn(
            "z-50 overflow-hidden border border-navy-700/90 bg-navy-900 shadow-2xl shadow-black/60",
            // Mobile bottom sheet
            "fixed inset-x-0 bottom-0 rounded-t-2xl p-4 pb-6 safe-pb",
            // Desktop anchored popover
            "sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:mt-2 sm:w-[330px] sm:rounded-xl sm:p-4"
          )}
        >
          {/* Mobile grab handle */}
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-navy-600 sm:hidden" />

          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Date Range
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-navy-800 hover:text-slate-100 sm:hidden"
              aria-label="Close date picker"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* One-Tap Quick Presets */}
          <div className="grid grid-cols-3 gap-2">
            {PRESETS.map((preset) => {
              const range = preset.getRange();
              const isSelected = range.from === dateFrom && range.to === dateTo;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={cn(
                    "min-h-[40px] rounded-lg border px-2 py-2 text-xs font-medium transition-colors",
                    isSelected
                      ? "border-gold-500/70 bg-gold-500/15 text-gold-300"
                      : "border-navy-700 bg-navy-850 text-slate-300 hover:border-navy-600 hover:bg-navy-800 hover:text-slate-100"
                  )}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>

          {/* Divider */}
          <div className="my-4 flex items-center gap-2">
            <div className="h-px flex-1 bg-navy-700/80" />
            <span className="text-[10px] font-medium uppercase tracking-widest text-slate-500">
              Custom Range
            </span>
            <div className="h-px flex-1 bg-navy-700/80" />
          </div>

          {/* Clean Dark-Mode Date Inputs */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="drp-from" className="mb-1 block text-[11px] font-medium text-slate-400">
                From
              </label>
              <input
                id="drp-from"
                type="date"
                value={draftFrom}
                onChange={(e) => setDraftFrom(e.target.value)}
                className="date-input-dark min-h-[44px] w-full rounded-lg border border-navy-600 bg-navy-950 px-2.5 py-2 text-xs font-medium text-slate-100 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500/40"
              />
            </div>
            <div>
              <label htmlFor="drp-to" className="mb-1 block text-[11px] font-medium text-slate-400">
                To
              </label>
              <input
                id="drp-to"
                type="date"
                value={draftTo}
                onChange={(e) => setDraftTo(e.target.value)}
                className="date-input-dark min-h-[44px] w-full rounded-lg border border-navy-600 bg-navy-950 px-2.5 py-2 text-xs font-medium text-slate-100 focus:border-gold-500 focus:outline-none focus:ring-1 focus:ring-gold-500/40"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={clear}
              className="min-h-[44px] flex-1 rounded-lg border border-navy-600 bg-navy-850 px-3 text-xs font-medium text-slate-300 transition-colors hover:bg-navy-800 hover:text-slate-100"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={applyCustom}
              className="min-h-[44px] flex-1 rounded-lg border border-gold-400/50 bg-gold-500 px-3 text-xs font-semibold text-navy-950 transition-colors hover:bg-gold-400"
            >
              Apply Range
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
