"""Security and functional tests for Super Admin endpoints (/api/v1/admin/*)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.models import Crop, Farm, Plot, Profile, ScanReport
from app.db.session import get_db
from app.main import create_app


@dataclass
class FakeScan:
    id: UUID
    owner_id: UUID
    deleted_at: datetime | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))


class _FakeQuery:
    """Minimal SQLAlchemy-like query evaluator over in-memory dataclass collections."""

    def __init__(self, rows: list, model):
        self._rows = list(rows)
        self._model = model

    def _matches(self, row, expr) -> bool:
        clause = getattr(expr, "left", None)
        right = getattr(expr, "right", None)
        op_name = getattr(getattr(expr, "operator", None), "__name__", "")
        # Handle SQLAlchemy OR (...)
        if hasattr(expr, "clauses"):
            return any(self._matches(row, c) for c in expr.clauses)
        if clause is None:
            return True
        col_name = getattr(clause, "name", None)
        if col_name is None:
            return True
        val = getattr(row, col_name, None)
        right_cls = right.__class__.__name__
        if right_cls == "True_":
            target = True
        elif right_cls == "False_":
            target = False
        elif right_cls == "Null":
            target = None
        else:
            target = getattr(right, "value", None)
        if op_name == "is_":
            return val is target
        if op_name == "eq":
            return val == target
        if op_name == "in_op":
            return val in (target or ())
        if op_name == "ilike_op":
            if val is None or target is None:
                return False
            needle = str(target).strip("%").lower()
            return needle in str(val).lower()
        return True

    def filter(self, *exprs):
        rows = self._rows
        for expr in exprs:
            rows = [r for r in rows if self._matches(r, expr)]
        return _FakeQuery(rows, self._model)

    def order_by(self, *_args):
        return self

    def offset(self, n: int):
        return _FakeQuery(self._rows[n:], self._model)

    def limit(self, n: int):
        return _FakeQuery(self._rows[:n], self._model)

    def count(self) -> int:
        return len(self._rows)

    def all(self) -> list:
        return list(self._rows)

    def first(self):
        return self._rows[0] if self._rows else None


class _FakeDbSession:
    def __init__(self, datasets: dict):
        self._datasets = datasets

    def query(self, model):
        return _FakeQuery(self._datasets.get(model, []), model)


def _setup_super_admin_with_data(test_env):
    admin_uid = test_env["farmer_a"].user_id
    admin_profile = test_env["profile_repo"].items[admin_uid]
    admin_profile.role = "super_admin"
    admin_profile.is_active = True

    f1 = test_env["profile_repo"].items[test_env["farmer_b"].user_id]
    f1.full_name = "Ramesh Patil"
    f1.phone = "9876543210"
    f1.district = "Nashik"
    f1.state = "Maharashtra"
    f1.is_active = True

    f2_id = uuid4()
    from tests.conftest import FakeCrop, FakeFarm, FakePlot, FakeProfile

    f2 = FakeProfile(
        id=f2_id,
        full_name="Suresh Deshmukh",
        phone="9123456789",
        preferred_language="hi",
        district="Pune",
        state="Maharashtra",
        is_active=False,
    )
    test_env["profile_repo"].items[f2_id] = f2

    farm1 = FakeFarm(
        id=uuid4(),
        owner_id=f1.id,
        name="Green Valley Farm",
        village="Niphad",
        district="Nashik",
        state="Maharashtra",
        area=Decimal("5.5"),
    )
    farm2 = FakeFarm(
        id=uuid4(),
        owner_id=f2.id,
        name="Deccan Orchard",
        village="Baramati",
        district="Pune",
        state="Maharashtra",
        area=Decimal("3.0"),
    )
    plot1 = FakePlot(
        id=uuid4(),
        farm_id=farm1.id,
        owner_id=f1.id,
        name="North Plot",
        area=Decimal("2.0"),
        soil_type="Black cotton",
        irrigation_type="Drip",
    )
    crop1 = FakeCrop(
        id=uuid4(),
        plot_id=plot1.id,
        owner_id=f1.id,
        crop_name="Tomato",
        variety="Pusa Ruby",
        sowing_date=date(2026, 6, 1),
        current_stage="Flowering",
        status="active",
    )
    scan1 = FakeScan(id=uuid4(), owner_id=f1.id)

    datasets = {
        Profile: list(test_env["profile_repo"].items.values()),
        Farm: [farm1, farm2],
        Plot: [plot1],
        Crop: [crop1],
        ScanReport: [scan1],
    }
    test_env["app"].dependency_overrides[get_db] = lambda: _FakeDbSession(datasets)
    return {"f1": f1, "f2": f2, "farm1": farm1, "farm2": farm2, "plot1": plot1, "crop1": crop1}


def test_admin_routes_require_authentication():
    client = TestClient(create_app(Settings(app_env="test", supabase_jwt_secret="s" * 32)))
    sample_id = uuid4()
    assert client.get("/api/v1/admin/me").status_code == 401
    assert client.get("/api/v1/admin/farmers").status_code == 401
    assert client.get(f"/api/v1/admin/farmers/{sample_id}").status_code == 401
    assert client.get("/api/v1/admin/farms").status_code == 401
    assert client.get(f"/api/v1/admin/farms/{sample_id}").status_code == 401


def test_ordinary_farmer_cannot_access_admin_routes(test_env):
    client = test_env["client"]
    sample_id = uuid4()
    assert client.get("/api/v1/admin/me").status_code == 403
    assert client.get("/api/v1/admin/overview").status_code == 403
    assert client.get("/api/v1/admin/audit-logs").status_code == 403
    assert client.get("/api/v1/admin/farmers").status_code == 403
    assert client.get(f"/api/v1/admin/farmers/{sample_id}").status_code == 403
    assert client.get("/api/v1/admin/farms").status_code == 403
    assert client.get(f"/api/v1/admin/farms/{sample_id}").status_code == 403


def test_inactive_super_admin_is_forbidden(test_env):
    uid = test_env["farmer_a"].user_id
    profile = test_env["profile_repo"].items[uid]
    profile.role = "super_admin"
    profile.is_active = False
    assert test_env["client"].get("/api/v1/admin/me").status_code == 403
    assert test_env["client"].get("/api/v1/admin/farmers").status_code == 403
    assert test_env["client"].get("/api/v1/admin/farms").status_code == 403


def test_active_super_admin_can_access_admin_me(test_env):
    uid = test_env["farmer_a"].user_id
    profile = test_env["profile_repo"].items[uid]
    profile.role = "super_admin"
    profile.is_active = True

    resp = test_env["client"].get("/api/v1/admin/me")
    assert resp.status_code == 200
    data = resp.json()
    assert data["role"] == "super_admin"
    assert data["is_active"] is True


def test_admin_farmers_list_search_filter_pagination(test_env):
    _setup_super_admin_with_data(test_env)
    client = test_env["client"]

    all_resp = client.get("/api/v1/admin/farmers?limit=1&offset=0")
    assert all_resp.status_code == 200
    body = all_resp.json()
    assert body["total"] == 2
    assert body["limit"] == 1
    assert body["offset"] == 0
    assert len(body["items"]) == 1

    search_resp = client.get("/api/v1/admin/farmers?q=Ramesh")
    assert search_resp.status_code == 200
    search_body = search_resp.json()
    assert search_body["total"] == 1
    assert search_body["items"][0]["full_name"] == "Ramesh Patil"
    assert search_body["items"][0]["farm_count"] == 1
    assert search_body["items"][0]["scan_count"] == 1

    active_resp = client.get("/api/v1/admin/farmers?is_active=false")
    assert active_resp.status_code == 200
    active_body = active_resp.json()
    assert active_body["total"] == 1
    assert active_body["items"][0]["full_name"] == "Suresh Deshmukh"


def test_admin_farmer_detail_and_not_found(test_env):
    seeded = _setup_super_admin_with_data(test_env)
    client = test_env["client"]

    resp = client.get(f"/api/v1/admin/farmers/{seeded['f1'].id}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["full_name"] == "Ramesh Patil"
    assert body["scan_count"] == 1
    assert len(body["farms"]) == 1
    assert body["farms"][0]["plot_count"] == 1
    assert body["farms"][0]["crop_count"] == 1

    assert client.get(f"/api/v1/admin/farmers/{uuid4()}").status_code == 404


def test_admin_farms_list_search_and_detail(test_env):
    seeded = _setup_super_admin_with_data(test_env)
    client = test_env["client"]

    list_resp = client.get("/api/v1/admin/farms?limit=1&offset=0")
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 2
    assert len(list_resp.json()["items"]) == 1

    search_resp = client.get("/api/v1/admin/farms?q=Green")
    assert search_resp.status_code == 200
    search_items = search_resp.json()["items"]
    assert len(search_items) == 1
    assert search_items[0]["owner_name"] == "Ramesh Patil"
    assert search_items[0]["plot_count"] == 1
    assert search_items[0]["crop_count"] == 1

    detail_resp = client.get(f"/api/v1/admin/farms/{seeded['farm1'].id}")
    assert detail_resp.status_code == 200
    detail = detail_resp.json()
    assert detail["name"] == "Green Valley Farm"
    assert len(detail["plots"]) == 1
    assert detail["plots"][0]["crops"][0]["crop_name"] == "Tomato"

    assert client.get(f"/api/v1/admin/farms/{uuid4()}").status_code == 404
