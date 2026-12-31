"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminMe, fetchAdminMe, setStoredToken } from "@/lib/adminApi";
import { ADMIN_DASHBOARD_ROUTE, buildLoginRedirectUrl } from "@/lib/adminRoutes";

const NAV_ITEMS = [
  { href: ADMIN_DASHBOARD_ROUTE, label: "Dashboard & Analytics" },
  { href: "/farmers", label: "Farmers" },
  { href: "/farms", label: "Farms" },
  { href: "/plots", label: "Plots" },
  { href: "/crops", label: "Crops" },
  { href: "/scans", label: "Scan Reports" },
  { href: "/diseases", label: "Disease Knowledge" },
  { href: "/advisories", label: "Advisory Management" },
  { href: "/content", label: "Blog & Content" },
  { href: "/audit-logs", label: "Audit Logs" },
  { href: "/settings", label: "Settings & Profile" },
];

const SEGMENT_LABELS: Record<string, string> = {
  analytics: "Analytics & Exports",
  farmers: "Farmers",
  farms: "Farms",
  plots: "Plots",
  crops: "Crops",
  scans: "Scan Reports",
  diseases: "Disease Knowledge",
  advisories: "Advisory Management",
  content: "Blog & Content",
  "audit-logs": "Audit Logs",
  settings: "Settings & Profile",
  new: "New",
};

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminMe | null>(null);
  const [checking, setChecking] = useState(true);
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    let active = true;
    fetchAdminMe()
      .then((me) => {
        if (active) {
          setAdmin(me);
          setChecking(false);
        }
      })
      .catch(() => {
        if (active) {
          setStoredToken(null);
          setChecking(false);
          router.replace(buildLoginRedirectUrl(pathname));
        }
      });
    return () => {
      active = false;
    };
  }, [pathname, router]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  if (checking) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        Verifying Super Admin session…
      </div>
    );
  }
  if (!admin) return null;

  const segments = pathname.split("/").filter(Boolean);
  const breadcrumbs = segments.map((seg, idx) => {
    const href = `/${segments.slice(0, idx + 1).join("/")}`;
    const label = SEGMENT_LABELS[seg] ?? (seg.length > 16 ? `${seg.slice(0, 8)}…` : seg);
    return { href, label, isLast: idx === segments.length - 1 };
  });

  return (
    <div className="layout">
      {drawerOpen && (
        <div
          className="drawer-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside className={`sidebar${drawerOpen ? " open" : ""}`} aria-label="Primary navigation">
        <div className="brand" style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect width="24" height="24" rx="7" fill="#ffffff" fillOpacity="0.16" />
            <path d="M17 7C11.5 7 7.5 10.5 7.5 16.5C13.5 16.5 17 12.5 17 7Z" fill="#84cc16" />
          </svg>
          <span>CropDoctor AI</span>
        </div>
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-link${isActiveRoute(pathname, item.href) ? " active" : ""}`}
          >
            {item.label}
          </Link>
        ))}
      </aside>
      <div className="main">
        <header className="topbar">
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button
              type="button"
              className="menu-toggle"
              aria-label="Toggle navigation menu"
              onClick={() => setDrawerOpen((v) => !v)}
            >
              ☰
            </button>
            <div>
              <strong>{admin.full_name}</strong>{" "}
              <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
                ({admin.role})
              </span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Link href="/settings" className="btn-outline btn-sm" style={{ textDecoration: "none" }}>
              Profile
            </Link>
            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => {
                setStoredToken(null);
                router.replace("/login");
              }}
            >
              Sign Out
            </button>
          </div>
        </header>
        <main className="content">
          {breadcrumbs.length > 0 && (
            <nav className="breadcrumbs" aria-label="Breadcrumb">
              <Link href={ADMIN_DASHBOARD_ROUTE}>Dashboard</Link>
              {breadcrumbs.map((b) => (
                <span key={b.href} style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                  <span>/</span>
                  {b.isLast ? <span>{b.label}</span> : <Link href={b.href}>{b.label}</Link>}
                </span>
              ))}
            </nav>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
