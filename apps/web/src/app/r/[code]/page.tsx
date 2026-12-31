import { SharedReportPayload, SharedReportView } from "@/components/SharedReportView";
import { API_BASE_URL } from "@/lib/publicApi";

async function fetchSharedReport(code: string): Promise<SharedReportPayload | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/public/shared-reports/${encodeURIComponent(code)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as SharedReportPayload;
  } catch {
    return null;
  }
}

export default async function ShortSharedReportPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const data = await fetchSharedReport(code);
  return <SharedReportView data={data} />;
}
