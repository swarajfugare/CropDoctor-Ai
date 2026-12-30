"""Tests for Phase 5 APIs: Reports, Advisories, Follow-ups, Diary, Expenses."""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from app.api.v1.deps import (
    get_advisory_repo,
    get_crop_repo,
    get_diary_repo,
    get_expense_repo,
    get_farm_repo,
    get_follow_up_repo,
    get_reports_repo,
)


@dataclass
class FakeFollowUp:
    id: UUID
    owner_id: UUID
    crop_id: UUID
    scan_id: UUID | None = None
    image_path: str | None = None
    notes: str | None = None
    observed_status: str = "monitoring"
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class FakeDiary:
    id: UUID
    owner_id: UUID
    farm_id: UUID
    activity_type: str
    activity_date: date
    plot_id: UUID | None = None
    crop_id: UUID | None = None
    notes: str | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


@dataclass
class FakeExpense:
    id: UUID
    owner_id: UUID
    farm_id: UUID
    category: str
    amount: Decimal
    expense_date: date
    crop_id: UUID | None = None
    currency: str = "INR"
    notes: str | None = None
    created_at: datetime = field(default_factory=lambda: datetime.now(UTC))
    updated_at: datetime = field(default_factory=lambda: datetime.now(UTC))


class InMemoryFollowUpRepo:
    def __init__(self):
        self.items: dict[UUID, FakeFollowUp] = {}

    def list_by_owner(self, owner_id: UUID, crop_id: UUID | None = None):
        return [
            x
            for x in self.items.values()
            if x.owner_id == owner_id and (crop_id is None or x.crop_id == crop_id)
        ]

    def get_by_id_and_owner(self, fid: UUID, owner_id: UUID):
        x = self.items.get(fid)
        return x if x and x.owner_id == owner_id else None

    def create(self, owner_id: UUID, data: dict):
        x = FakeFollowUp(id=uuid4(), owner_id=owner_id, **data)
        self.items[x.id] = x
        return x

    def update(self, item: FakeFollowUp, updates: dict):
        for k, v in updates.items():
            setattr(item, k, v)
        return item

    def delete(self, item: FakeFollowUp):
        self.items.pop(item.id, None)


class InMemoryDiaryRepo:
    def __init__(self):
        self.items: dict[UUID, FakeDiary] = {}

    def list_by_owner(
        self, owner_id: UUID, farm_id=None, crop_id=None, date_from=None, date_to=None
    ):
        return [
            x
            for x in self.items.values()
            if x.owner_id == owner_id
            and (farm_id is None or x.farm_id == farm_id)
            and (crop_id is None or x.crop_id == crop_id)
            and (date_from is None or x.activity_date >= date_from)
            and (date_to is None or x.activity_date <= date_to)
        ]

    def get_by_id_and_owner(self, eid: UUID, owner_id: UUID):
        x = self.items.get(eid)
        return x if x and x.owner_id == owner_id else None

    def create(self, owner_id: UUID, data: dict):
        x = FakeDiary(id=uuid4(), owner_id=owner_id, **data)
        self.items[x.id] = x
        return x

    def update(self, item: FakeDiary, updates: dict):
        for k, v in updates.items():
            setattr(item, k, v)
        return item

    def delete(self, item: FakeDiary):
        self.items.pop(item.id, None)


class InMemoryExpenseRepo:
    def __init__(self):
        self.items: dict[UUID, FakeExpense] = {}

    def list_by_owner(
        self,
        owner_id: UUID,
        farm_id=None,
        crop_id=None,
        category=None,
        date_from=None,
        date_to=None,
    ):
        return [
            x
            for x in self.items.values()
            if x.owner_id == owner_id
            and (farm_id is None or x.farm_id == farm_id)
            and (crop_id is None or x.crop_id == crop_id)
            and (category is None or x.category == category)
            and (date_from is None or x.expense_date >= date_from)
            and (date_to is None or x.expense_date <= date_to)
        ]

    def get_by_id_and_owner(self, eid: UUID, owner_id: UUID):
        x = self.items.get(eid)
        return x if x and x.owner_id == owner_id else None

    def create(self, owner_id: UUID, data: dict):
        x = FakeExpense(id=uuid4(), owner_id=owner_id, **data)
        self.items[x.id] = x
        return x

    def update(self, item: FakeExpense, updates: dict):
        for k, v in updates.items():
            setattr(item, k, v)
        return item

    def delete(self, item: FakeExpense):
        self.items.pop(item.id, None)


class FakeAdvisoryRepo:
    def list_approved(self, language: str = "en", crop_name: str | None = None):
        return []

    def get_approved_by_id(self, advisory_id: UUID):
        return None


class FakeReportsRepo:
    def __init__(self, farm_repo, plot_repo, crop_repo, fu_repo, exp_repo, diary_repo):
        self.farm_repo = farm_repo
        self.plot_repo = plot_repo
        self.crop_repo = crop_repo
        self.fu_repo = fu_repo
        self.exp_repo = exp_repo
        self.diary_repo = diary_repo

    def build_overview(self, owner_id: UUID, date_from=None, date_to=None):
        farms = self.farm_repo.list_by_owner(owner_id)
        exps = self.exp_repo.list_by_owner(owner_id, date_from=date_from, date_to=date_to)
        fus = self.fu_repo.list_by_owner(owner_id)
        total_exp = sum((Decimal(str(e.amount)) for e in exps), Decimal("0.00"))
        return {
            "total_farms": len(farms),
            "total_plots": len(
                [p for p in self.plot_repo.items.values() if p.owner_id == owner_id]
            ),
            "total_crops": len(
                [c for c in self.crop_repo.items.values() if c.owner_id == owner_id]
            ),
            "total_scans": 0,
            "pending_follow_ups": len([f for f in fus if f.observed_status != "resolved"]),
            "total_expenses": total_exp,
            "currency": "INR",
            "scans_by_farm": [],
            "scans_by_crop": [],
            "expenses_by_category": [],
        }

    def build_expense_report(self, owner_id: UUID, date_from=None, date_to=None):
        exps = self.exp_repo.list_by_owner(owner_id, date_from=date_from, date_to=date_to)
        total = sum((Decimal(str(e.amount)) for e in exps), Decimal("0.00"))
        return {
            "total_amount": total,
            "currency": "INR",
            "count": len(exps),
            "by_category": [],
            "by_month": [],
        }

    def build_crop_timeline(self, crop_id: UUID, owner_id: UUID):
        crop = self.crop_repo.get_by_id_and_owner(crop_id, owner_id)
        if crop is None:
            return None
        diary = self.diary_repo.list_by_owner(owner_id, crop_id=crop_id)
        fus = self.fu_repo.list_by_owner(owner_id, crop_id=crop_id)
        exps = self.exp_repo.list_by_owner(owner_id, crop_id=crop_id)
        return {
            "crop_id": crop.id,
            "crop_name": crop.crop_name,
            "variety": crop.variety,
            "status": crop.status,
            "sowing_date": crop.sowing_date,
            "plot_id": crop.plot_id,
            "farm_id": None,
            "total_scans": 0,
            "total_follow_ups": len(fus),
            "total_diary_entries": len(diary),
            "total_expenses": sum((Decimal(str(e.amount)) for e in exps), Decimal("0.00")),
            "events": [
                {
                    "event_type": "crop_added",
                    "title": f"Crop added: {crop.crop_name}",
                    "timestamp": crop.created_at,
                    "description": crop.variety,
                    "record_id": crop.id,
                }
            ],
        }


def test_phase5_crud_reports_advisories_and_isolation(test_env):
    fu_repo = InMemoryFollowUpRepo()
    diary_repo = InMemoryDiaryRepo()
    exp_repo = InMemoryExpenseRepo()
    app = test_env["app"]
    app.dependency_overrides[get_farm_repo] = lambda: test_env["farm_repo"]
    app.dependency_overrides[get_crop_repo] = lambda: test_env["crop_repo"]
    app.dependency_overrides[get_follow_up_repo] = lambda: fu_repo
    app.dependency_overrides[get_diary_repo] = lambda: diary_repo
    app.dependency_overrides[get_expense_repo] = lambda: exp_repo
    app.dependency_overrides[get_advisory_repo] = lambda: FakeAdvisoryRepo()
    app.dependency_overrides[get_reports_repo] = lambda: FakeReportsRepo(
        test_env["farm_repo"],
        test_env["plot_repo"],
        test_env["crop_repo"],
        fu_repo,
        exp_repo,
        diary_repo,
    )

    client = test_env["client"]
    farm = client.post("/api/v1/farms", json={"name": "Phase 5 Farm"}).json()
    plot = client.post(f"/api/v1/farms/{farm['id']}/plots", json={"name": "Plot 1"}).json()
    crop = client.post(f"/api/v1/plots/{plot['id']}/crops", json={"crop_name": "Tomato"}).json()

    # Follow-up CRUD
    fu = client.post(
        "/api/v1/follow-ups", json={"crop_id": crop["id"], "notes": "Check leaves"}
    ).json()
    assert (
        client.put(
            f"/api/v1/follow-ups/{fu['id']}", json={"observed_status": "improving"}
        ).status_code
        == 200
    )

    # Diary CRUD
    diary = client.post(
        "/api/v1/diary",
        json={
            "farm_id": farm["id"],
            "crop_id": crop["id"],
            "activity_type": "Irrigation",
            "activity_date": "2026-12-30",
        },
    ).json()
    assert len(client.get("/api/v1/diary").json()) == 1

    # Expenses CRUD
    exp = client.post(
        "/api/v1/expenses",
        json={
            "farm_id": farm["id"],
            "crop_id": crop["id"],
            "category": "Seeds",
            "amount": "450.00",
            "expense_date": "2026-12-30",
        },
    ).json()
    assert len(client.get("/api/v1/expenses").json()) == 1

    # Reports & Timeline
    overview = client.get("/api/v1/reports/overview").json()
    assert overview["total_farms"] == 1
    assert overview["total_expenses"] == "450.00"
    assert overview["pending_follow_ups"] == 1

    timeline = client.get(f"/api/v1/reports/crop-health/{crop['id']}").json()
    assert timeline["total_diary_entries"] == 1
    assert timeline["total_follow_ups"] == 1
    assert timeline["total_expenses"] == "450.00"

    # Advisories honest empty state when no approved records exist
    assert client.get("/api/v1/advisories?language=en").json() == []

    # Invalid date range rejected with 422
    bad_range = client.get("/api/v1/reports/overview?date_from=2026-12-30&date_to=2026-12-01")
    assert bad_range.status_code == 422
    assert bad_range.json()["error"]["code"] == "INVALID_DATE_RANGE"

    bad_exp = client.get("/api/v1/reports/expenses?date_from=2026-12-30&date_to=2026-12-01")
    assert bad_exp.status_code == 422

    # Cross-user isolation
    test_env["set_user"](test_env["farmer_b"])
    assert client.get(f"/api/v1/reports/crop-health/{crop['id']}").status_code == 404
    assert client.delete(f"/api/v1/follow-ups/{fu['id']}").status_code == 404
    assert client.delete(f"/api/v1/diary/{diary['id']}").status_code == 404
    assert client.delete(f"/api/v1/expenses/{exp['id']}").status_code == 404
