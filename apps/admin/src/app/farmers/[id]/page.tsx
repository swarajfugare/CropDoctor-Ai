"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { AdminShell } from "@/components/AdminShell";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { useToast } from "@/components/ToastProvider";
import { fetchFarmerDetail, updateAdminFarmer } from "@/lib/adminApi";
import { invalidateAdminQueries } from "@/lib/adminQueryCache";
import { useAdminQuery } from "@/lib/useAdminQuery";

export default function FarmerDetailPage() {
  const { notify } = useToast();
  const params = useParams<{ id: string }>();
  const farmerId = params?.id ?? "";
  const [confirmToggle, setConfirmToggle] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const {
    data: farmer,
    isLoading: loading,
    error,
    refetch,
  } = useAdminQuery(
    farmerId ? `admin:farmer:${farmerId}` : null,
    () => fetchFarmerDetail(farmerId),
    { staleTimeMs: 45_000, gcTimeMs: 300_000 },
  );

  async function toggleFarmerStatus() {
    if (!farmer) return;
    setUpdatingStatus(true);
    try {
      const nextActive = !farmer.is_active;
      await updateAdminFarmer(farmer.id, { is_active: nextActive });
      invalidateAdminQueries("admin:farmer");
      await refetch();
      setConfirmToggle(false);
      notify(
        nextActive ? "Farmer account reactivated." : "Farmer account suspended.",
        "success",
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Failed to update farmer status.", "error");
    } finally {
      setUpdatingStatus(false);
    }
  }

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
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span className={`badge ${farmer.is_active ? "badge-active" : "badge-inactive"}`}>
                  {farmer.is_active ? "Active" : "Inactive"}
                </span>
                <button
                  type="button"
                  className={farmer.is_active ? "btn btn-danger btn-sm" : "btn btn-sm"}
                  onClick={() => setConfirmToggle(true)}
                >
                  {farmer.is_active ? "Suspend Account" : "Reactivate Account"}
                </button>
              </div>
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
      <ConfirmDialog
        open={confirmToggle}
        title={farmer?.is_active ? "Suspend Farmer Account?" : "Reactivate Farmer Account?"}
        message={
          farmer?.is_active
            ? `Suspending ${farmer.full_name} will mark their profile inactive and record an audit log entry.`
            : `Reactivating ${farmer?.full_name ?? "this farmer"} will restore active status and record an audit log entry.`
        }
        confirmLabel={farmer?.is_active ? "Suspend" : "Reactivate"}
        danger={Boolean(farmer?.is_active)}
        busy={updatingStatus}
        onConfirm={() => void toggleFarmerStatus()}
        onCancel={() => setConfirmToggle(false)}
      />
    </AdminShell>
  );
}
