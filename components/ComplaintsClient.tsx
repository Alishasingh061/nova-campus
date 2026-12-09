"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Filter,
  Search,
} from "lucide-react";
import type { ComplaintSummary } from "../lib/portal-data";
import type { RoleName } from "../lib/portal-schemas";
import { COMPLAINT_CATEGORIES, COMPLAINT_PRIORITIES, COMPLAINT_STATUSES } from "../lib/portal-schemas";
import { ComplaintStatusBadge, PriorityBadge } from "./StatusBadge";

type Props = {
  complaints: ComplaintSummary[];
  userRole: RoleName;
};

export default function ComplaintsClient({ complaints, userRole }: Props) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [categoryFilter, setCategoryFilter] = useState("ALL");
  const [priorityFilter, setPriorityFilter] = useState("ALL");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return complaints.filter((c) => {
      if (q && !c.id.toLowerCase().includes(q) && !c.title.toLowerCase().includes(q) && !c.studentName.toLowerCase().includes(q)) {
        return false;
      }
      if (statusFilter !== "ALL" && c.status !== statusFilter) return false;
      if (categoryFilter !== "ALL" && c.category !== categoryFilter) return false;
      if (priorityFilter !== "ALL" && c.priority !== priorityFilter) return false;
      return true;
    });
  }, [complaints, query, statusFilter, categoryFilter, priorityFilter]);

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-line bg-surface p-4 shadow-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-48 flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden="true" />
            <label htmlFor="complaint-search" className="sr-only">
              Search complaints
            </label>
            <input
              id="complaint-search"
              type="text"
              placeholder={userRole === "admin" ? "Search by ID, title, or student…" : "Search by ID or title…"}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-line bg-canvas pl-9 pr-3 text-sm text-ink"
            />
          </div>
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <Filter size={15} className="text-muted" aria-hidden="true" />
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink sm:flex-none"
            >
              <option value="ALL">All Statuses</option>
              {COMPLAINT_STATUSES.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink sm:flex-none"
            >
              <option value="ALL">All Categories</option>
              {COMPLAINT_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <select
              aria-label="Filter by priority"
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              className="min-h-10 min-w-0 flex-1 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink sm:flex-none"
            >
              <option value="ALL">All Priorities</option>
              {COMPLAINT_PRIORITIES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
        </div>

        <p role="status" aria-live="polite" aria-atomic="true" className="mt-2 text-xs text-muted">
          Showing {filtered.length} of {complaints.length} complaint{complaints.length === 1 ? "" : "s"}
        </p>
      </section>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center shadow-xs">
          <p className="text-sm font-semibold text-ink">No complaints found</p>
          <p className="mt-1 text-xs text-muted">
            {complaints.length === 0
              ? "No complaints have been submitted yet."
              : "Try adjusting your search or filters."}
          </p>
          {userRole === "student" && complaints.length === 0 && (
            <Link
              href="/complaints/new"
              className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-strong"
            >
              File your first complaint
            </Link>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((complaint) => (
            <Link
              key={complaint.id}
              href={`/complaints/${complaint.id}`}
              className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line bg-surface p-4 shadow-xs transition-colors hover:bg-brand-soft/30"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-muted">{complaint.id}</span>
                  <span className="rounded-full bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted">
                    {complaint.category}
                  </span>
                  {userRole === "admin" && (
                    <span className="text-xs text-muted">
                      · {complaint.studentName}
                      {complaint.rollNumber ? ` (${complaint.rollNumber})` : ""}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-sm font-semibold text-ink">{complaint.title}</p>
                <p className="mt-1 line-clamp-2 text-xs text-muted">{complaint.description}</p>
                {complaint.assignedDepartment && (
                  <p className="mt-1.5 text-[11px] text-muted">
                    Assigned to: {complaint.assignedDepartment}
                    {complaint.assignedAdminName ? ` · ${complaint.assignedAdminName}` : ""}
                  </p>
                )}
                <p className="mt-1.5 text-[11px] text-muted">
                  Submitted {new Date(complaint.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                  {" · "}Updated {new Date(complaint.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <ComplaintStatusBadge status={complaint.status} />
                <PriorityBadge priority={complaint.priority} />
                <ArrowRight size={15} className="text-muted" aria-hidden="true" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
