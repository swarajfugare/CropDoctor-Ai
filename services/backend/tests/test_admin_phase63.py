"""Phase 6.3 tests for Scan Review Center & Disease Knowledge Management."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from decimal import Decimal
from unittest.mock import AsyncMock, patch
from uuid import UUID, uuid4

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.models import (
    AdminAuditLog,
    Crop,
    DiseaseKnowledge,
    Farm,
    Profile,
    ScanFeedback,
    ScanReport,
)
from app.db.session import get_db
from app.main import create_app


@dataclass
class FakeScanFull:
    id: UUID
    owner_id: UUID
    farm_id: UUID
    plot_id: UUID | None = None
    crop_id: UUID | None = None
    disease_id: UUID | None = None
    client_record_id: UUID | None = None
    image_path: str = "private/scan1.jpg"
    predicted_issue: str = "tomato_early_blight"
    confidence: Decimal | None = Decimal("0.8123")
    model_version: str = "mobilenetv3-small-v1"
    is_low_confidence: bool = False
    review_status: str = "pending_review"
    farmer_notes: str | None = "Spots on lower leaves"
    admin_notes: str | None = None
    inference_meta: dict = field(default_factory=lambda: {"blur_score": 145.2})
    deleted_at: datetime | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class FakeFeedback:
    id: UUID
    scan_id: UUID
    user_id: UUID
    feedback_type: str
    comment: str | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))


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
        elif rcls == "Null":
            target = None
        else:
            target = getattr(right, "value", None)
        if op_name == "is_":
            return val is target
        if op_name == "eq":
            return val == target
        if op_name == "ge":
            return val is not None and val >= target
        if op_name == "le":
            return val is not None and val <= target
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
        self.committed = False

    def query(self, model):
        return _Query(self.datasets.get(model, []))

    def add(self, obj):
        self.datasets.setdefault(obj.__class__, []).append(obj)

    def commit(self):
        self.committed = True

    def rollback(self):
        pass


def _seed(test_env):
    from tests.conftest import FakeCrop, FakeFarm

    admin_uid = test_env["farmer_a"].user_id
    admin_profile = test_env["profile_repo"].items[admin_uid]
    admin_profile.role = "super_admin"
    admin_profile.is_active = True

    farmer = test_env["profile_repo"].items[test_env["farmer_b"].user_id]
    farm = FakeFarm(id=uuid4(), owner_id=farmer.id, name="Demo Farm")
    crop = FakeCrop(id=uuid4(), plot_id=uuid4(), owner_id=farmer.id, crop_name="Tomato")
    scan = FakeScanFull(id=uuid4(), owner_id=farmer.id, farm_id=farm.id, crop_id=crop.id)
    fb = FakeFeedback(id=uuid4(), scan_id=scan.id, user_id=farmer.id, feedback_type="helpful")

    datasets = {
        Profile: list(test_env["profile_repo"].items.values()),
        Farm: [farm],
        Crop: [crop],
        ScanReport: [scan],
        ScanFeedback: [fb],
        AdminAuditLog: [],
        DiseaseKnowledge: [],
    }
    db = _FakeDb(datasets)
    test_env["app"].dependency_overrides[get_db] = lambda: db
    return {"db": db, "scan": scan, "crop": crop, "farm": farm}


def test_phase63_requires_authentication():
    client = TestClient(create_app(Settings(app_env="test", supabase_jwt_secret="s" * 32)))
    sid = uuid4()
    assert client.get("/api/v1/admin/scans").status_code == 401
    assert client.get(f"/api/v1/admin/scans/{sid}").status_code == 401
    rev = client.post(
        f"/api/v1/admin/scans/{sid}/review",
        json={"action": "confirm_prediction"},
    )
    assert rev.status_code == 401
    assert client.get("/api/v1/admin/diseases").status_code == 401
    dis = client.post(
        "/api/v1/admin/diseases",
        json={"crop_name": "Tomato", "disease_name": "Blight", "symptoms": "Spots"},
    )
    assert dis.status_code == 401


def test_phase63_forbids_ordinary_farmer(test_env):
    client = test_env["client"]
    sid = uuid4()
    assert client.get("/api/v1/admin/scans").status_code == 403
    assert client.get(f"/api/v1/admin/scans/{sid}").status_code == 403
    rev = client.post(
        f"/api/v1/admin/scans/{sid}/review",
        json={"action": "confirm_prediction"},
    )
    assert rev.status_code == 403
    assert client.get("/api/v1/admin/diseases").status_code == 403
    assert client.get(f"/api/v1/admin/diseases/{sid}").status_code == 403


def test_scan_queue_detail_and_signed_url_expiry(test_env):
    seeded = _seed(test_env)
    client = test_env["client"]

    # Date range validation
    bad = client.get("/api/v1/admin/scans?date_from=2026-12-30&date_to=2026-12-01")
    assert bad.status_code == 422

    # Queue list + filter
    res = client.get("/api/v1/admin/scans?review_status=pending_review&crop_name=Tomato")
    assert res.status_code == 200
    assert res.json()["total"] == 1
    assert res.json()["items"][0]["predicted_issue"] == "tomato_early_blight"

    # Detail with mocked signed URL
    with patch(
        "app.services.storage_service.SupabaseStorageService.create_signed_url",
        new=AsyncMock(return_value="https://example.supabase.co/signed/scan1.jpg"),
    ) as mock_sign:
        det = client.get(f"/api/v1/admin/scans/{seeded['scan'].id}")
        assert det.status_code == 200
        body = det.json()
        assert body["image_url_expires_in_seconds"] == 900
        assert body["image_signed_url"] == "https://example.supabase.co/signed/scan1.jpg"
        assert len(body["feedback"]) == 1
        mock_sign.assert_awaited_once_with("private/scan1.jpg", expires_in_seconds=900)

    assert client.get(f"/api/v1/admin/scans/{uuid4()}").status_code == 404


def test_human_review_preserves_ai_prediction_and_audits(test_env):
    seeded = _seed(test_env)
    client = test_env["client"]
    sid = seeded["scan"].id

    # Missing classification on correction -> 422
    bad = client.post(
        f"/api/v1/admin/scans/{sid}/review",
        json={"action": "correct_classification"},
    )
    assert bad.status_code == 422

    # Conflict check -> 409
    conflict = client.post(
        f"/api/v1/admin/scans/{sid}/review",
        json={"action": "mark_inconclusive", "expected_review_status": "reviewed"},
    )
    assert conflict.status_code == 409

    # Valid correction -> 200, predicted_issue preserved, audit log created
    ok = client.post(
        f"/api/v1/admin/scans/{sid}/review",
        json={
            "action": "correct_classification",
            "reviewed_classification": "tomato_late_blight",
            "reviewer_notes": "Lesions match late blight margin pattern.",
            "expected_review_status": "pending_review",
        },
    )
    assert ok.status_code == 200
    body = ok.json()
    assert body["original_predicted_issue"] == "tomato_early_blight"
    assert body["reviewed_classification"] == "tomato_late_blight"
    assert body["review_status"] == "reviewed"
    # Original AI prediction on record MUST stay untouched
    assert seeded["scan"].predicted_issue == "tomato_early_blight"
    assert len(seeded["db"].datasets[AdminAuditLog]) == 1
    assert seeded["db"].datasets[AdminAuditLog][0].action == "scan_review:correct_classification"


def test_disease_knowledge_crud_and_publish_guard(test_env):
    seeded = _seed(test_env)
    client = test_env["client"]

    # Cannot publish unreviewed content
    unrev = client.post(
        "/api/v1/admin/diseases",
        json={
            "crop_name": "Tomato",
            "disease_name": "Early Blight",
            "symptoms": "Concentric brown rings on older leaves.",
            "language": "en",
            "is_published": True,
        },
    )
    assert unrev.status_code == 422

    # Create draft in Marathi
    created = client.post(
        "/api/v1/admin/diseases",
        json={
            "crop_name": "Tomato",
            "disease_name": "लवकर येणारा करपा",
            "symptoms": "जुन्या पानांवर गोल तपकिरी डाग दिसतात.",
            "prevention": "पिकांची फेरपालट करा आणि पाण्याचा निचरा ठेवा.",
            "language": "mr",
            "is_published": False,
        },
    )
    assert created.status_code == 201
    did = created.json()["id"]
    assert created.json()["is_published"] is False

    # List filtered by language
    listed = client.get("/api/v1/admin/diseases?language=mr&is_published=false")
    assert listed.status_code == 200
    assert listed.json()["total"] == 1

    # Update with reviewer + publish
    upd = client.put(
        f"/api/v1/admin/diseases/{did}",
        json={"reviewed_by": "Agronomy Reviewer", "is_published": True},
    )
    assert upd.status_code == 200
    assert upd.json()["is_published"] is True
    assert upd.json()["reviewed_at"] is not None

    # Audit entries recorded for create + update
    assert len(seeded["db"].datasets[AdminAuditLog]) == 2
    assert client.get(f"/api/v1/admin/diseases/{uuid4()}").status_code == 404
