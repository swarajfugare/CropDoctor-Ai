"""Tests for Plot CRUD and parent farm ownership validation (mocked repositories)."""

from __future__ import annotations


def test_plot_crud_and_ownership_isolation(test_env):
    client = test_env["client"]
    farm = client.post("/api/v1/farms", json={"name": "Plot Owner Farm"}).json()
    farm_id = farm["id"]

    # Farmer A creates & lists plot
    plot = client.post(
        f"/api/v1/farms/{farm_id}/plots",
        json={"name": "Plot 1", "soil_type": "Black cotton", "irrigation_type": "Drip"},
    )
    assert plot.status_code == 201
    plot_id = plot.json()["id"]

    listed = client.get(f"/api/v1/farms/{farm_id}/plots")
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    # Farmer A updates plot
    updated = client.put(f"/api/v1/plots/{plot_id}", json={"name": "Plot 1 Updated"})
    assert updated.status_code == 200
    assert updated.json()["name"] == "Plot 1 Updated"

    # Farmer B cannot list, create, update, or delete on Farmer A's farm/plot
    test_env["set_user"](test_env["farmer_b"])
    assert client.get(f"/api/v1/farms/{farm_id}/plots").status_code == 404
    resp = client.post(f"/api/v1/farms/{farm_id}/plots", json={"name": "Intruder"})
    assert resp.status_code == 404
    assert client.put(f"/api/v1/plots/{plot_id}", json={"name": "Hijack"}).status_code == 404
    assert client.delete(f"/api/v1/plots/{plot_id}").status_code == 404

    # Farmer A deletes plot
    test_env["set_user"](test_env["farmer_a"])
    assert client.delete(f"/api/v1/plots/{plot_id}").status_code == 204
    assert client.get(f"/api/v1/farms/{farm_id}/plots").json() == []
