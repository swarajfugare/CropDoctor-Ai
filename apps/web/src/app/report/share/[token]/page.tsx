import { SharedReportPayload, SharedReportView } from "@/components/SharedReportView";
import { API_BASE_URL } from "@/lib/publicApi";

async function fetchSharedReport(token: string): Promise<SharedReportPayload | null> {
  try {
    const res = await fetch(
      `${API_BASE_URL}/public/shared-reports/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    return (await res.json()) as SharedReportPayload;
  } catch {
    return null;
  }
}

export default async function SharedReportPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await fetchSharedReport(token);
  return <SharedReportView data={data} />;
}
