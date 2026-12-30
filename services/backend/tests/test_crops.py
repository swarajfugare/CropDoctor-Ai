"""Tests for Crop CRUD and parent plot ownership validation (mocked repositories)."""

from __future__ import annotations


def test_crop_crud_and_ownership_isolation(test_env):
    client = test_env["client"]
    farm = client.post("/api/v1/farms", json={"name": "Crop Owner Farm"}).json()
    plot = client.post(f"/api/v1/farms/{farm['id']}/plots", json={"name": "East Plot"}).json()
    plot_id = plot["id"]

    # Farmer A creates & lists crop
    crop_resp = client.post(
        f"/api/v1/plots/{plot_id}/crops",
        json={"crop_name": "Tomato", "variety": "Hybrid", "current_stage": "flowering"},
    )
    assert crop_resp.status_code == 201
    crop_id = crop_resp.json()["id"]

    listed = client.get(f"/api/v1/plots/{plot_id}/crops")
    assert listed.status_code == 200
    assert len(listed.json()) == 1

    # Farmer A updates crop
    upd = client.put(f"/api/v1/crops/{crop_id}", json={"status": "harvested"})
    assert upd.status_code == 200
    assert upd.json()["status"] == "harvested"

    # Farmer B cannot access or mutate Farmer A's plot/crop
    test_env["set_user"](test_env["farmer_b"])
    assert client.get(f"/api/v1/plots/{plot_id}/crops").status_code == 404
    resp = client.post(f"/api/v1/plots/{plot_id}/crops", json={"crop_name": "Onion"})
    assert resp.status_code == 404
    assert client.put(f"/api/v1/crops/{crop_id}", json={"status": "archived"}).status_code == 404
    assert client.delete(f"/api/v1/crops/{crop_id}").status_code == 404

    # Farmer A deletes crop
    test_env["set_user"](test_env["farmer_a"])
    assert client.delete(f"/api/v1/crops/{crop_id}").status_code == 204
    assert client.get(f"/api/v1/plots/{plot_id}/crops").json() == []
