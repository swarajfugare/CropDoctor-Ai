"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useAdminAuth } from "@/components/AdminAuthProvider";
import { listAdminContactMessages } from "@/lib/adminApi";
import { ADMIN_DASHBOARD_ROUTE, buildLoginRedirectUrl } from "@/lib/adminRoutes";
import { useAdminQuery } from "@/lib/useAdminQuery";

interface NavGroup {
  label: string;
  items: Array<{ href: string; label: string; icon: string }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: ADMIN_DASHBOARD_ROUTE, label: "Dashboard & Analytics", icon: "grid" }],
  },
  {
    label: "Farmer Management",
    items: [
      { href: "/farmers", label: "Farmers", icon: "users" },
      { href: "/farms", label: "Farms", icon: "map" },
      { href: "/plots", label: "Plots", icon: "layers" },
      { href: "/crops", label: "Crops", icon: "sprout" },
    ],
  },
  {
    label: "Crop Intelligence",
    items: [
      { href: "/scans", label: "Scan Reports", icon: "scan" },
      { href: "/diseases", label: "Disease Knowledge", icon: "book" },
      { href: "/advisories", label: "Advisories", icon: "shield" },
    ],
  },
  {
    label: "Content Management",
    items: [
      { href: "/content", label: "Blogs", icon: "file" },
      { href: "/announcements", label: "Announcements", icon: "bell" },
    ],
  },
  {
    label: "Communication",
    items: [
      { href: "/notifications", label: "Push Notifications", icon: "bell" },
      { href: "/contact-messages", label: "Contact Messages", icon: "mail" },
    ],
  },
  {
    label: "Platform",
    items: [
      { href: "/audit-logs", label: "Activity Logs", icon: "list" },
      { href: "/settings", label: "Settings & Profile", icon: "settings" },
    ],
  },
];

const SEGMENT_LABELS: Record<string, string> = {
  analytics: "Dashboard & Analytics",
  farmers: "Farmers",
  farms: "Farms",
  plots: "Plots",
  crops: "Crops",
  scans: "Scan Reports",
  diseases: "Disease Knowledge",
  advisories: "Advisories",
  content: "Blogs",
  announcements: "Announcements",
  notifications: "Push Notifications",
  "contact-messages": "Contact Messages",
  "audit-logs": "Activity Logs",
  settings: "Settings & Profile",
  new: "New",
};

function NavIcon({ name }: { name: string }) {
  const props = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (name) {
    case "grid":
      return <svg {...props}><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>;
    case "users":
      return <svg {...props}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></svg>;
    case "map":
      return <svg {...props}><polygon points="3 6 9 3 15 6 21 3 21 18 15 21 9 18 3 21" /><line x1="9" y1="3" x2="9" y2="18" /><line x1="15" y1="6" x2="15" y2="21" /></svg>;
    case "layers":
      return <svg {...props}><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></svg>;
    case "sprout":
      return <svg {...props}><path d="M7 20h10" /><path d="M10 20c5.5-2.5.8-6.4 3-10" /><path d="M9.5 9.4c1.1.8 1.8 2.2 2.3 3.7-2 .4-3.5.4-4.8-.3-1.2-.6-2.3-1.9-3-4.2 2.8-.5 4.4 0 5.5.8z" /><path d="M14.1 6a7 7 0 0 0-1.1 4c1.9-.1 3.3-.6 4.3-1.4 1-1 1.6-2.3 1.7-4.6-2.7.1-4 1-4.9 2z" /></svg>;
    case "scan":
      return <svg {...props}><path d="M3 7V5a2 2 0 0 1 2-2h2" /><path d="M17 3h2a2 2 0 0 1 2 2v2" /><path d="M21 17v2a2 2 0 0 1-2 2h-2" /><path d="M7 21H5a2 2 0 0 1-2-2v-2" /><line x1="7" y1="12" x2="17" y2="12" /></svg>;
    case "book":
      return <svg {...props}><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" /></svg>;
    case "shield":
      return <svg {...props}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>;
    case "file":
      return <svg {...props}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>;
    case "bell":
      return <svg {...props}><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>;
    case "mail":
      return <svg {...props}><rect width="20" height="16" x="2" y="4" rx="2" /><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" /></svg>;
    case "list":
      return <svg {...props}><line x1="8" y1="6" x2="21" y2="6" /><line x1="8" y1="12" x2="21" y2="12" /><line x1="8" y1="18" x2="21" y2="18" /><circle cx="3" cy="6" r="1" /><circle cx="3" cy="12" r="1" /><circle cx="3" cy="18" r="1" /></svg>;
    default:
      return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>;
  }
}

function isActiveRoute(pathname: string, href: string): boolean {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { admin, checking, signOut } = useAdminAuth();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const unreadContactsQuery = useAdminQuery(
    admin ? "admin:unread-contacts-count" : null,
    () => listAdminContactMessages({ is_read: "false", limit: 1 }),
    { staleTimeMs: 30_000, gcTimeMs: 10 * 60_000 },
  );
  const unreadMessages = unreadContactsQuery.data?.total ?? 0;

  useEffect(() => {
    try {
      if (localStorage.getItem("cropdoctor_admin_sidebar_collapsed") === "true") {
        setCollapsed(true);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (!checking && !admin) {
      router.replace(buildLoginRedirectUrl(pathname));
    }
  }, [admin, checking, pathname, router]);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("cropdoctor_admin_sidebar_collapsed", String(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  if (checking) {
    return (
      <div style={{ padding: 48, textAlign: "center", color: "var(--muted)" }}>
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

  const initials = admin.full_name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("") || "SA";

  return (
    <div className={`layout${collapsed ? " layout-collapsed" : ""}`}>
      {drawerOpen && (
        <div
          className="drawer-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside className={`sidebar${drawerOpen ? " open" : ""}`} aria-label="Primary navigation">
        <div className="sidebar-brand">
          <Link
            href={ADMIN_DASHBOARD_ROUTE}
            style={{ display: "inline-flex", alignItems: "center", gap: 10, textDecoration: "none", color: "#fff" }}
          >
            <img
              src="/brand/symbol.png"
              alt="CropDoctor AI"
              width={30}
              height={30}
              style={{ borderRadius: 8, background: "rgba(255,255,255,0.92)", padding: 2 }}
            />
            <span className="sidebar-brand-text" style={{ fontWeight: 800, fontSize: "1.05rem" }}>
              CropDoctor AI
            </span>
          </Link>
        </div>

        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <div className="sidebar-section-label">{group.label}</div>
            <div className="nav-group">
              {group.items.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={`nav-link${isActiveRoute(pathname, item.href) ? " active" : ""}`}
                >
                  <NavIcon name={item.icon} />
                  <span className="nav-link-text">{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        ))}
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu-toggle"
              aria-label="Toggle navigation menu"
              onClick={() => setDrawerOpen((v) => !v)}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>

            <button
              type="button"
              className="icon-btn desktop-collapse-toggle"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={toggleCollapse}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                <rect x="3" y="3" width="18" height="18" rx="2" />
                <line x1="9" y1="3" x2="9" y2="21" />
              </svg>
            </button>

            <div className="admin-pill">
              <span className="admin-avatar">{initials}</span>
              <span style={{ fontWeight: 700 }}>{admin.full_name}</span>
              <span className="pill" style={{ fontSize: "0.7rem" }}>Super Admin</span>
            </div>
          </div>

          <div className="topbar-right">
            <Link
              href="/contact-messages"
              className="icon-btn"
              title="Unread Contact Messages"
              aria-label={`Contact Messages (${unreadMessages} unread)`}
            >
              <NavIcon name="mail" />
              {unreadMessages > 0 && <span className="notif-dot">{unreadMessages}</span>}
            </Link>

            <Link href="/settings" className="btn-outline btn-sm">
              Settings
            </Link>

            <button
              type="button"
              className="btn-outline btn-sm"
              onClick={() => {
                signOut();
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
