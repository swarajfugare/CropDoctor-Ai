export const ADMIN_DASHBOARD_ROUTE = "/analytics";

export const ALLOWED_ADMIN_PREFIXES = [
  "/analytics",
  "/farmers",
  "/farms",
  "/plots",
  "/crops",
  "/scans",
  "/diseases",
  "/advisories",
  "/content",
  "/announcements",
  "/notifications",
  "/contact-messages",
  "/audit-logs",
  "/settings",
] as const;

/**
 * Validates that a post-login redirect target is an internal Admin Panel route.
 * Rejects "/", "/login", public website routes ("/mr", "/hi", "/en"), external URLs,
 * protocol-relative URLs ("//..."), and backslashes to prevent open redirects and
 * accidental redirects to the public homepage.
 */
export function isAllowedAdminRoute(rawPath: string | null | undefined): boolean {
  if (!rawPath || typeof rawPath !== "string") return false;
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//")) return false;
  if (trimmed.includes("\\") || trimmed.includes("://") || /[\s\u0000-\u001f]/.test(trimmed)) {
    return false;
  }

  const qIdx = trimmed.indexOf("?");
  const hIdx = trimmed.indexOf("#");
  const endIdx =
    qIdx >= 0 && hIdx >= 0 ? Math.min(qIdx, hIdx) : qIdx >= 0 ? qIdx : hIdx >= 0 ? hIdx : trimmed.length;
  const pathname = trimmed.slice(0, endIdx);

  return ALLOWED_ADMIN_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

export function resolveSafeAdminRedirect(rawReturnTo: string | null | undefined): string {
  if (isAllowedAdminRoute(rawReturnTo)) {
    return rawReturnTo!.trim();
  }
  return ADMIN_DASHBOARD_ROUTE;
}

export function buildLoginRedirectUrl(currentPath: string | null | undefined): string {
  if (isAllowedAdminRoute(currentPath)) {
    return `/login?returnTo=${encodeURIComponent(currentPath!.trim())}`;
  }
  return "/login";
}
