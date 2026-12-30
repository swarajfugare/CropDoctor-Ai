"""Phase 6.4 tests for Agricultural Advisory Management Center."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.models import AdminAuditLog, AdvisoryContent, DiseaseKnowledge, Profile
from app.db.session import get_db
from app.main import create_app


class _Query:
    def __init__(self, rows: list):
        self._rows = list(rows)

    def _matches(self, row, expr) -> bool:
        if hasattr(expr, "clauses"):
            return any(self._matches(row, c) for c in expr.clauses)
        clause = getattr(expr, "left", None)
        right = getattr(expr, "right", None)
        op_name = getattr(getattr(expr, "operator", None), "__name__", "")
        col_name = getattr(clause, "name", None)
        if col_name is None:
            return True
        val = getattr(row, col_name, None)
        rcls = right.__class__.__name__
        if rcls == "True_":
            target = True
        elif rcls == "False_":
            target = False
        else:
            target = getattr(right, "value", None)
        if op_name == "eq":
            return val == target
        if op_name == "in_op":
            return val in (target or ())
        if op_name == "ilike_op":
            if val is None or target is None:
                return False
            return str(target).strip("%").lower() in str(val).lower()
        return True

    def filter(self, *exprs):
        rows = self._rows
        for e in exprs:
            rows = [r for r in rows if self._matches(r, e)]
        return _Query(rows)

    def order_by(self, *_args):
        return self

    def offset(self, n: int):
        return _Query(self._rows[n:])

    def limit(self, n: int):
        return _Query(self._rows[:n])

    def count(self) -> int:
        return len(self._rows)

    def all(self) -> list:
        return list(self._rows)

    def first(self):
        return self._rows[0] if self._rows else None


class _FakeDb:
    def __init__(self, datasets: dict):
        self.datasets = datasets

    def query(self, model):
        return _Query(self.datasets.get(model, []))

    def add(self, obj):
        self.datasets.setdefault(obj.__class__, []).append(obj)

    def commit(self):
        pass


def _seed(test_env):
    admin_uid = test_env["farmer_a"].user_id
    admin_profile = test_env["profile_repo"].items[admin_uid]
    admin_profile.role = "super_admin"
    admin_profile.is_active = True

    now = datetime.now(UTC)
    disease = DiseaseKnowledge(
        id=uuid4(),
        crop_name="Tomato",
        disease_name="Early Blight",
        symptoms="Dark concentric spots on older leaves.",
        language="en",
        is_published=True,
        reviewed_by="Agronomy Reviewer",
        reviewed_at=now,
        created_at=now,
        updated_at=now,
    )
    db = _FakeDb(
        {
            Profile: list(test_env["profile_repo"].items.values()),
            DiseaseKnowledge: [disease],
            AdvisoryContent: [],
            AdminAuditLog: [],
        }
    )
    test_env["app"].dependency_overrides[get_db] = lambda: db
    return {"db": db, "disease": disease}


def test_advisories_require_auth():
    client = TestClient(create_app(Settings(app_env="test", supabase_jwt_secret="s" * 32)))
    aid = uuid4()
    assert client.get("/api/v1/admin/advisories").status_code == 401
    assert client.get(f"/api/v1/admin/advisories/{aid}").status_code == 401
    assert client.post("/api/v1/admin/advisories", json={}).status_code == 401
    assert client.put(f"/api/v1/admin/advisories/{aid}", json={}).status_code == 401


def test_advisories_forbid_farmer(test_env):
    client = test_env["client"]
    aid = uuid4()
    assert client.get("/api/v1/admin/advisories").status_code == 403
    assert client.get(f"/api/v1/admin/advisories/{aid}").status_code == 403


def test_advisory_workflow_and_audit_logs(test_env):
    seeded = _seed(test_env)
    client = test_env["client"]
    did = str(seeded["disease"].id)

    # Cannot create directly as approved
    bad_create = client.post(
        "/api/v1/admin/advisories",
        json={
            "disease_id": did,
            "language": "en",
            "title": "Direct approve blocked",
            "content": "Should fail.",
            "review_status": "approved",
        },
    )
    assert bad_create.status_code == 422

    # Missing disease_id -> 404
    missing_dis = client.post(
        "/api/v1/admin/advisories",
        json={
            "disease_id": str(uuid4()),
            "language": "hi",
            "title": "टमाटर देखभाल",
            "content": "सामान्य देखभाल जानकारी।",
        },
    )
    assert missing_dis.status_code == 404

    # Create valid draft in Marathi
    created = client.post(
        "/api/v1/admin/advisories",
        json={
            "disease_id": did,
            "language": "mr",
            "title": "टोमॅटो पीक काळजी",
            "content": "पिकांमध्ये हवा खेळती राहील याची काळजी घ्या.",
            "safety_note": "कोणतीही रासायनिक फवारणी तज्ञांच्या सल्ल्याशिवाय करू नका.",
            "region": "Maharashtra",
        },
    )
    assert created.status_code == 201
    aid = created.json()["id"]
    assert created.json()["review_status"] == "draft"
    assert created.json()["is_visible_to_farmers"] is False

    # Direct draft -> approved blocked (422)
    jump = client.put(f"/api/v1/admin/advisories/{aid}", json={"review_status": "approved"})
    assert jump.status_code == 422

    # draft -> under_review -> approved
    r1 = client.put(f"/api/v1/admin/advisories/{aid}", json={"review_status": "under_review"})
    assert r1.status_code == 200
    assert r1.json()["review_status"] == "under_review"
    assert r1.json()["is_visible_to_farmers"] is False

    r2 = client.put(f"/api/v1/admin/advisories/{aid}", json={"review_status": "approved"})
    assert r2.status_code == 200
    assert r2.json()["review_status"] == "approved"
    assert r2.json()["is_visible_to_farmers"] is True

    # Filter & detail check
    lst = client.get("/api/v1/admin/advisories?language=mr&review_status=approved&crop_name=Tomato")
    assert lst.status_code == 200
    assert lst.json()["total"] == 1

    det = client.get(f"/api/v1/admin/advisories/{aid}")
    assert det.status_code == 200
    assert len(det.json()["audit_history"]) == 3

    # Audit log count matches create + 2 transitions
    assert len(seeded["db"].datasets[AdminAuditLog]) == 3
    assert client.get(f"/api/v1/admin/advisories/{uuid4()}").status_code == 404
