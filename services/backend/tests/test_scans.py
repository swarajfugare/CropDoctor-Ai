"""Tests for /api/v1/scans endpoints (quality gate, honesty, validation, ownership)."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, datetime
from uuid import UUID, uuid4

import cv2
import numpy as np

from app.api.v1.deps import get_scan_service
from app.core.config import Settings
from app.services.ai_adapter import CropDiseaseAIAdapter
from app.services.scan_service import ScanService


@dataclass
class FakeScan:
    id: UUID
    owner_id: UUID
    farm_id: UUID
    plot_id: UUID | None
    crop_id: UUID | None
    disease_id: UUID | None
    client_record_id: UUID | None
    image_path: str
    predicted_issue: str
    confidence: object
    model_version: str
    is_low_confidence: bool
    review_status: str
    farmer_notes: str | None
    inference_meta: dict
    deleted_at: datetime | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class FakeFeedback:
    id: UUID
    scan_id: UUID
    user_id: UUID
    feedback_type: str
    comment: str | None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))


class InMemoryScanRepo:
    def __init__(self) -> None:
        self.scans: dict[UUID, FakeScan] = {}
        self.feedbacks: list[FakeFeedback] = []

    def get_by_client_record_id(self, owner_id: UUID, client_record_id: UUID):
        return next(
            (
                s
                for s in self.scans.values()
                if s.owner_id == owner_id and s.client_record_id == client_record_id
            ),
            None,
        )

    def create_scan(self, data: dict):
        scan = FakeScan(**data)
        self.scans[scan.id] = scan
        return scan

    def list_scans(self, owner_id, farm_id=None, plot_id=None, crop_id=None, limit=50):
        out = [s for s in self.scans.values() if s.owner_id == owner_id]
        if farm_id:
            out = [s for s in out if s.farm_id == farm_id]
        if plot_id:
            out = [s for s in out if s.plot_id == plot_id]
        if crop_id:
            out = [s for s in out if s.crop_id == crop_id]
        return out[:limit]

    def get_by_id_and_owner(self, scan_id: UUID, owner_id: UUID):
        s = self.scans.get(scan_id)
        return s if s and s.owner_id == owner_id else None

    def create_feedback(
        self, scan_id: UUID, user_id: UUID, feedback_type: str, comment: str | None
    ):
        fb = FakeFeedback(
            id=uuid4(),
            scan_id=scan_id,
            user_id=user_id,
            feedback_type=feedback_type,
            comment=comment,
        )
        self.feedbacks.append(fb)
        return fb

    def find_published_knowledge(self, predicted_issue: str, language: str = "en"):
        return None, None


class FakeStorage:
    async def upload_private_image(self, object_path: str, data: bytes, content_type: str) -> bool:
        return True

    async def create_signed_url(self, object_path: str, expires_in_seconds: int = 900):
        return f"https://storage.local/signed/{object_path}"


def _leaf_png_bytes(blur: bool = False) -> bytes:
    img = np.full((320, 320, 3), (40, 140, 50), dtype=np.uint8)
    for y in range(20, 300, 16):
        cv2.line(img, (20, y), (300, y), (30, 180, 40), 2)
    if blur:
        img = cv2.GaussianBlur(img, (35, 35), 15)
    ok, buf = cv2.imencode(".png", img)
    assert ok
    return buf.tobytes()


def _wire_scan_service(test_env):
    scan_repo = InMemoryScanRepo()
    settings = Settings(app_env="test", ai_model_dir=None, max_upload_size_mb=5)
    service = ScanService(
        scan_repo=scan_repo,
        farm_repo=test_env["farm_repo"],
        plot_repo=test_env["plot_repo"],
        crop_repo=test_env["crop_repo"],
        storage=FakeStorage(),
        ai_adapter=CropDiseaseAIAdapter(model_dir=None, confidence_threshold=0.70),
        settings=settings,
    )
    test_env["app"].dependency_overrides[get_scan_service] = lambda: service
    return scan_repo


def test_scan_analyze_history_feedback_and_isolation(test_env):
    _wire_scan_service(test_env)
    client = test_env["client"]
    farm = client.post("/api/v1/farms", json={"name": "Scan Farm"}).json()
    plot = client.post(f"/api/v1/farms/{farm['id']}/plots", json={"name": "Plot 1"}).json()
    crop = client.post(f"/api/v1/plots/{plot['id']}/crops", json={"crop_name": "Tomato"}).json()

    resp = client.post(
        "/api/v1/scans/analyze",
        data={
            "farm_id": farm["id"],
            "plot_id": plot["id"],
            "crop_id": crop["id"],
            "language": "en",
        },
        files={"image": ("leaf.png", _leaf_png_bytes(), "image/png")},
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["predicted_issue"] == "unable_to_identify_reliably"
    assert data["model_ready"] is False
    assert data["confidence"] is None
    assert data["quality"]["is_acceptable"] is True
    assert data["signed_image_url"].startswith("https://storage.local/signed/")
    scan_id = data["id"]

    # List & filter
    assert len(client.get(f"/api/v1/scans?crop_id={crop['id']}").json()) == 1
    assert client.get(f"/api/v1/scans/{scan_id}").status_code == 200

    # Feedback
    fb = client.post(
        f"/api/v1/scans/{scan_id}/feedback",
        json={"feedback_type": "helpful", "comment": "Clear quality check"},
    )
    assert fb.status_code == 201

    # Cross-user isolation
    test_env["set_user"](test_env["farmer_b"])
    assert client.get("/api/v1/scans").json() == []
    assert client.get(f"/api/v1/scans/{scan_id}").status_code == 404
    assert client.post(
        f"/api/v1/scans/{scan_id}/feedback",
        json={"feedback_type": "unclear"},
    ).status_code == 404


def test_scan_rejects_bad_type_magic_bytes_and_flags_blur(test_env):
    _wire_scan_service(test_env)
    client = test_env["client"]
    farm = client.post("/api/v1/farms", json={"name": "Validation Farm"}).json()

    bad_type = client.post(
        "/api/v1/scans/analyze",
        data={"farm_id": farm["id"]},
        files={"image": ("notes.txt", b"hello", "text/plain")},
    )
    assert bad_type.status_code == 415

    bad_magic = client.post(
        "/api/v1/scans/analyze",
        data={"farm_id": farm["id"]},
        files={"image": ("fake.png", b"not-a-png", "image/png")},
    )
    assert bad_magic.status_code == 400

    blurry = client.post(
        "/api/v1/scans/analyze",
        data={"farm_id": farm["id"]},
        files={"image": ("blur.png", _leaf_png_bytes(blur=True), "image/png")},
    )
    assert blurry.status_code == 201
    assert blurry.json()["quality"]["is_acceptable"] is False
    assert "blurry_image" in blurry.json()["quality"]["issues"]
