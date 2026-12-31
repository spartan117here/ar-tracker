import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  });
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDays(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  if (value < 1) {
    const hrs = Math.round(value * 24);
    return hrs <= 0 ? "Today" : `${hrs}h`;
  }
  const days = Math.round(value);
  return `${days}d`;
}

export function formatDaysLong(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  if (value < 1) {
    const hrs = Math.round(value * 24);
    return hrs <= 0 ? "Today" : `${hrs} hr${hrs === 1 ? "" : "s"}`;
  }
  const days = Math.round(value);
  return `${days} day${days === 1 ? "" : "s"}`;
}

export function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  if (value >= 24) {
    const days = Math.round(value / 24);
    return `${days}d`;
  }
  const hrs = Math.round(value);
  return `${hrs}h`;
}

export function statusBadgeTone(status: string | null | undefined): "gold" | "emerald" | "rose" | "slate" | "amber" {
  const s = (status || "").trim().toLowerCase();
  if (s === "complete" || s === "completed" || s === "responded" || s === "acknowledged" || s === "approved") return "emerald";
  if (s === "in progress" || s === "pending_action" || s === "current" || s === "more info requested") return "gold";
  if (s === "cancelled" || s === "canceled" || s === "rejected" || s === "exhausted") return "rose";
  if (s === "awaiting_turn" || s === "pending_retry") return "amber";
  return "slate";
}
