"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminMe, fetchAdminMe, setStoredToken } from "@/lib/adminApi";

const NAV_ITEMS = [
  { href: "/", label: "Dashboard" },
  { href: "/farmers", label: "Farmers" },
  { href: "/farms", label: "Farms & Crops" },
  { href: "/scans", label: "Scan Reports" },
  { href: "/diseases", label: "Disease Knowledge" },
  { href: "/advisories", label: "Advisory Management" },
  { href: "/content", label: "Blog & Content" },
  { href: "/audit-logs", label: "Audit Logs" },
  { href: "/settings", label: "Settings" },
];

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminMe | null>(null);
  const [checking, setChecking] = useState(true);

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
          setChecking(false);
          router.replace("/login");
        }
      });
    return () => {
      active = false;
    };
  }, [router]);

  if (checking) {
    return (
      <div style={{ padding: 40, textAlign: "center" }}>
        Verifying Super Admin session…
      </div>
    );
  }
  if (!admin) return null;

  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">CropDoctor AI Admin</div>
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={`nav-link${pathname === item.href ? " active" : ""}`}
          >
            {item.label}
          </Link>
        ))}
      </aside>
      <div className="main">
        <header className="topbar">
          <div>
            <strong>{admin.full_name}</strong>{" "}
            <span style={{ color: "var(--muted)", fontSize: "0.85rem" }}>
              ({admin.role})
            </span>
          </div>
          <button
            className="btn-outline"
            onClick={() => {
              setStoredToken(null);
              router.replace("/login");
            }}
          >
            Sign Out
          </button>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}
