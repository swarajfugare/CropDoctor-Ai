"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { AdminFarmDetail, fetchAdminFarmDetail } from "@/lib/adminApi";

export default function FarmDetailPage() {
  const params = useParams<{ id: string }>();
  const farmId = params?.id ?? "";
  const [farm, setFarm] = useState<AdminFarmDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!farmId) return;
    setLoading(true);
    setError(null);
    fetchAdminFarmDetail(farmId)
      .then(setFarm)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load farm."))
      .finally(() => setLoading(false));
  }, [farmId]);

  const totalCrops = farm ? farm.plots.reduce((acc, p) => acc + p.crops.length, 0) : 0;

  return (
    <AdminShell>
      <div style={{ marginBottom: 14 }}>
        <Link className="link-primary" href="/farms">
          ← Back to Farms
        </Link>
      </div>

      {error && <div className="error">{error}</div>}

      {loading ? (
        <div className="card">
          <div className="skeleton" style={{ width: "35%" }} />
          <div className="skeleton" style={{ width: "75%" }} />
        </div>
      ) : farm ? (
        <>
          <div className="card" style={{ marginBottom: 16 }}>
            <h1 style={{ margin: "0 0 6px" }}>{farm.name}</h1>
            <p className="muted" style={{ margin: 0 }}>
              Owner:{" "}
              <Link className="link-primary" href={`/farmers/${farm.owner_id}`}>
                {farm.owner_name ?? farm.owner_id}
              </Link>
            </p>

            <div className="grid">
              <div>
                <h3>Location</h3>
                <div>
                  {[farm.village, farm.district, farm.state].filter(Boolean).join(", ") ||
                    farm.approximate_location ||
                    "—"}
                </div>
              </div>
              <div>
                <h3>Area</h3>
                <div>{farm.area != null ? `${farm.area} ${farm.area_unit}` : "—"}</div>
              </div>
              <div>
                <h3>Plots</h3>
                <div className="metric">{farm.plots.length}</div>
              </div>
              <div>
                <h3>Crops</h3>
                <div className="metric">{totalCrops}</div>
              </div>
            </div>
          </div>

          <h2 style={{ margin: "0 0 12px", fontSize: "1.1rem" }}>Plots &amp; Crops</h2>
          {farm.plots.length === 0 ? (
            <div className="card">
              <p className="muted" style={{ margin: 0 }}>
                No plots have been added to this farm yet.
              </p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 14 }}>
              {farm.plots.map((plot) => (
                <div className="card" key={plot.id}>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      flexWrap: "wrap",
                      gap: 8,
                      marginBottom: 10,
                    }}
                  >
                    <div>
                      <h2 style={{ margin: "0 0 4px", fontSize: "1.02rem" }}>{plot.name}</h2>
                      <p className="muted" style={{ margin: 0 }}>
                        Area: {plot.area != null ? `${plot.area} ${plot.area_unit}` : "—"} · Soil:{" "}
                        {plot.soil_type ?? "—"} · Irrigation: {plot.irrigation_type ?? "—"}
                      </p>
                    </div>
                    <span className="badge badge-neutral">
                      {plot.crops.length} {plot.crops.length === 1 ? "crop" : "crops"}
                    </span>
                  </div>

                  {plot.crops.length === 0 ? (
                    <p className="muted" style={{ margin: 0 }}>
                      No crops registered in this plot.
                    </p>
                  ) : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Crop</th>
                            <th>Variety</th>
                            <th>Sowing Date</th>
                            <th>Stage</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {plot.crops.map((crop) => (
                            <tr key={crop.id}>
                              <td>{crop.crop_name}</td>
                              <td>{crop.variety ?? "—"}</td>
                              <td>{crop.sowing_date ?? "—"}</td>
                              <td>{crop.current_stage ?? "—"}</td>
                              <td>
                                <span
                                  className={`badge ${
                                    crop.status === "active" ? "badge-active" : "badge-neutral"
                                  }`}
                                >
                                  {crop.status}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </>
      ) : null}
    </AdminShell>
  );
}
