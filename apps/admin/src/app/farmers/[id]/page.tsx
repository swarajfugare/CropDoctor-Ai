"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdminFarmerDetail, fetchFarmerDetail } from "@/lib/adminApi";

export default function FarmerDetailPage() {
  const params = useParams<{ id: string }>();
  const farmerId = params?.id ?? "";
  const [farmer, setFarmer] = useState<AdminFarmerDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!farmerId) return;
    setLoading(true);
    setError(null);
    fetchFarmerDetail(farmerId)
      .then(setFarmer)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load farmer."))
      .finally(() => setLoading(false));
  }, [farmerId]);

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/farmers">
          ← Back to Farmers
        </Link>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="card">
          <div className="skeleton" style={{ width: "35%" }} />
          <div className="skeleton" style={{ width: "70%" }} />
          <div className="skeleton" style={{ width: "55%" }} />
        </div>
      ) : farmer ? (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: 12,
                flexWrap: "wrap",
              }}
            >
              <div>
                <h1 style={{ margin: "0 0 6px" }}>{farmer.full_name}</h1>
                <p className="muted" style={{ margin: 0 }}>
                  Farmer ID: <code>{farmer.id}</code>
                </p>
              </div>
              <span className={`badge ${farmer.is_active ? "badge-active" : "badge-inactive"}`}>
                {farmer.is_active ? "Active" : "Inactive"}
              </span>
            </div>

            <div className="grid">
              <div>
                <h3>Phone</h3>
                <div>{farmer.phone ?? "Not provided"}</div>
              </div>
              <div>
                <h3>Preferred Language</h3>
                <div>{farmer.preferred_language.toUpperCase()}</div>
              </div>
              <div>
                <h3>Location</h3>
                <div>{[farmer.district, farmer.state].filter(Boolean).join(", ") || "—"}</div>
              </div>
              <div>
                <h3>Registered</h3>
                <div>{new Date(farmer.created_at).toLocaleDateString()}</div>
              </div>
              <div>
                <h3>Total Scans</h3>
                <div className="metric">{farmer.scan_count}</div>
              </div>
              <div>
                <h3>Registered Farms</h3>
                <div className="metric">{farmer.farms.length}</div>
              </div>
            </div>
          </div>

          <div className="card">
            <h2 style={{ margin: "0 0 12px", fontSize: "1.1rem" }}>Associated Farms</h2>
            {farmer.farms.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                This farmer has no registered farms yet.
              </p>
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Farm Name</th>
                      <th>Location</th>
                      <th>Area</th>
                      <th>Plots</th>
                      <th>Crops</th>
                      <th>Created</th>
                    </tr>
                  </thead>
                  <tbody>
                    {farmer.farms.map((farm) => (
                      <tr key={farm.id}>
                        <td>
                          <Link className="link-primary" href={`/farms/${farm.id}`}>
                            {farm.name}
                          </Link>
                        </td>
                        <td>
                          {[farm.village, farm.district, farm.state].filter(Boolean).join(", ") ||
                            farm.approximate_location ||
                            "—"}
                        </td>
                        <td>
                          {farm.area != null ? `${farm.area} ${farm.area_unit}` : "—"}
                        </td>
                        <td>{farm.plot_count}</td>
                        <td>{farm.crop_count}</td>
                        <td>{new Date(farm.created_at).toLocaleDateString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      ) : null}
    </AdminShell>
  );
}
