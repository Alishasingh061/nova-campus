"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  BookOpen,
  CalendarDays,
  CheckSquare,
  ClipboardList,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquareWarning,
  Settings,
  ShieldAlert,
  Sparkles,
  UserCircle,
  X,
} from "lucide-react";
import type { SessionUser } from "../lib/auth";
import PortalVoiceAssistant from "./PortalVoiceAssistant";

type PortalShellProps = {
  user: SessionUser;
  unreadNotifications: number;
  children: ReactNode;
};

export default function PortalShell({
  user,
  unreadNotifications,
  children,
}: PortalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/profile", label: "My Profile", icon: UserCircle },
    { href: "/subjects", label: "Subjects", icon: BookOpen },
    { href: "/schedule", label: "Class Schedule", icon: CalendarDays },
    { href: "/attendance", label: "Attendance", icon: CheckSquare },
    { href: "/complaints", label: "Complaints", icon: MessageSquareWarning },
    {
      href: "/complaints/tracking",
      label: "Complaint Tracking",
      icon: ClipboardList,
    },
    {
      href: "/notifications",
      label: "Notifications",
      icon: Bell,
      badge: unreadNotifications,
    },
    { href: "/settings", label: "Settings", icon: Settings },
    ...(user.role === "admin" || user.role === "faculty"
      ? [{ href: "/admin", label: "Admin Dashboard", icon: ShieldAlert }]
      : []),
    { href: "/", label: "NOVA Assistant", icon: Home },
  ];

  async function handleLogout() {
    setIsLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setIsLoggingOut(false);
    }
  }

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only z-50 focus:fixed focus:left-4 focus:top-4 focus:not-sr-only focus:rounded-lg focus:bg-brand focus:px-4 focus:py-3 focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={
                mobileNavOpen
                  ? "Close navigation menu"
                  : "Open navigation menu"
              }
              aria-expanded={mobileNavOpen}
              aria-controls="portal-navigation"
              className="inline-flex size-10 items-center justify-center rounded-xl border border-line bg-canvas text-ink lg:hidden"
            >
              {mobileNavOpen ? (
                <X size={18} aria-hidden="true" />
              ) : (
                <Menu size={18} aria-hidden="true" />
              )}
            </button>
            <Link href="/dashboard" className="flex items-center gap-2.5">
              <span className="flex size-9 items-center justify-center rounded-xl bg-brand text-white">
                <Sparkles size={18} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold text-ink">
                  NOVA Campus
                </span>
                <span className="block text-xs text-muted">
                  Student Management Portal
                </span>
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/notifications"
              aria-label={
                unreadNotifications > 0
                  ? `Notifications, ${unreadNotifications} unread`
                  : "Notifications"
              }
              className="relative inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-canvas px-3 text-xs font-medium text-ink hover:bg-brand-soft"
            >
              <Bell size={15} aria-hidden="true" className="text-brand" />
              <span className="hidden sm:inline">Alerts</span>
              {unreadNotifications > 0 && (
                <span
                  aria-hidden="true"
                  className="rounded-full bg-brand px-1.5 py-0.5 text-[11px] font-semibold text-white"
                >
                  {unreadNotifications}
                </span>
              )}
            </Link>

            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-ink">{user.fullName}</p>
              <p className="text-[11px] uppercase tracking-wide text-muted">
                {user.role}
                {user.profile?.rollNumber ? ` · ${user.profile.rollNumber}` : ""}
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleLogout()}
              disabled={isLoggingOut}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-ink hover:bg-canvas disabled:opacity-60"
            >
              <LogOut size={15} aria-hidden="true" />
              <span>{isLoggingOut ? "Signing out…" : "Log out"}</span>
            </button>
          </div>
        </div>
      </header>

      <PortalVoiceAssistant user={user} />

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[240px_1fr]">
        <aside
          id="portal-navigation"
          aria-label="Portal navigation"
          className={`${
            mobileNavOpen ? "block" : "hidden"
          } lg:block`}
        >
          <nav className="rounded-2xl border border-line bg-surface p-3 shadow-xs">
            <ul className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href ||
                      (item.href !== "/complaints" &&
                        pathname.startsWith(`${item.href}/`));

                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={() => setMobileNavOpen(false)}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-brand text-white"
                          : "text-ink hover:bg-brand-soft"
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon size={17} aria-hidden="true" />
                        <span>{item.label}</span>
                      </span>
                      {"badge" in item &&
                        typeof item.badge === "number" &&
                        item.badge > 0 && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                              active
                                ? "bg-white text-brand"
                                : "bg-brand-soft text-brand"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </aside>

        <main id="main-content" tabIndex={-1} className="min-w-0 space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
