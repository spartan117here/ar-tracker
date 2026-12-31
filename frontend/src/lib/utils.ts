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
  if (value < 1) return `${Math.round(value * 24)}h`;
  return `${value.toFixed(1)}d`;
}

export function formatHours(value: number | null | undefined): string {
  if (value === null || value === undefined) return "—";
  if (value >= 24) return `${(value / 24).toFixed(1)}d`;
  return `${value.toFixed(1)}h`;
}

export function statusBadgeTone(status: string | null | undefined): "gold" | "emerald" | "rose" | "slate" | "amber" {
  const s = (status || "").trim().toLowerCase();
  if (s === "completed" || s === "responded" || s === "acknowledged" || s === "approved") return "emerald";
  if (s === "in progress" || s === "pending_action" || s === "current") return "gold";
  if (s === "cancelled" || s === "canceled" || s === "rejected" || s === "exhausted") return "rose";
  if (s === "awaiting_turn" || s === "pending_retry") return "amber";
  return "slate";
}
