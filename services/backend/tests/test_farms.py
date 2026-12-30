"""Tests for Farm CRUD and owner isolation (mocked in-memory repositories)."""

from __future__ import annotations


def test_farm_crud_lifecycle(test_env):
    client = test_env["client"]

    # Create
    create_resp = client.post(
        "/api/v1/farms",
        json={"name": "North Field Farm", "district": "Pune", "area": "3.50", "area_unit": "acre"},
    )
    assert create_resp.status_code == 201
    farm = create_resp.json()
    farm_id = farm["id"]
    assert farm["owner_id"] == str(test_env["farmer_a"].user_id)

    # List
    list_resp = client.get("/api/v1/farms")
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    # Get
    get_resp = client.get(f"/api/v1/farms/{farm_id}")
    assert get_resp.status_code == 200
    assert get_resp.json()["name"] == "North Field Farm"

    # Update
    upd_resp = client.put(f"/api/v1/farms/{farm_id}", json={"name": "Renamed Farm"})
    assert upd_resp.status_code == 200
    assert upd_resp.json()["name"] == "Renamed Farm"

    # Delete (soft-delete)
    del_resp = client.delete(f"/api/v1/farms/{farm_id}")
    assert del_resp.status_code == 204
    assert client.get(f"/api/v1/farms/{farm_id}").status_code == 404


def test_farm_rejects_client_supplied_owner_id(test_env):
    resp = test_env["client"].post(
        "/api/v1/farms",
        json={"name": "Spoofed", "owner_id": str(test_env["farmer_b"].user_id)},
    )
    assert resp.status_code == 422


def test_farm_owner_isolation(test_env):
    client = test_env["client"]
    farm = client.post("/api/v1/farms", json={"name": "Farmer A Private Farm"}).json()

    test_env["set_user"](test_env["farmer_b"])
    assert client.get("/api/v1/farms").json() == []
    assert client.get(f"/api/v1/farms/{farm['id']}").status_code == 404
    assert client.put(f"/api/v1/farms/{farm['id']}", json={"name": "Hacked"}).status_code == 404
    assert client.delete(f"/api/v1/farms/{farm['id']}").status_code == 404
