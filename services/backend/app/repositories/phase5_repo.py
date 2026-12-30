"""Repositories for Phase 5 entities: follow-ups, diary, expenses, advisories, reports."""

from __future__ import annotations

from collections import Counter, defaultdict
from datetime import UTC, date, datetime
from decimal import Decimal
from uuid import UUID

from sqlalchemy.orm import Session

from app.db.models import (
    AdvisoryContent,
    Crop,
    DiseaseKnowledge,
    Expense,
    Farm,
    FarmDiary,
    FollowUpRecord,
    Plot,
    ScanReport,
)


class FollowUpRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_by_owner(self, owner_id: UUID, crop_id: UUID | None = None) -> list[FollowUpRecord]:
        q = self.db.query(FollowUpRecord).filter(FollowUpRecord.owner_id == owner_id)
        if crop_id is not None:
            q = q.filter(FollowUpRecord.crop_id == crop_id)
        return q.order_by(FollowUpRecord.created_at.desc()).all()

    def get_by_id_and_owner(self, follow_up_id: UUID, owner_id: UUID) -> FollowUpRecord | None:
        return (
            self.db.query(FollowUpRecord)
            .filter(FollowUpRecord.id == follow_up_id, FollowUpRecord.owner_id == owner_id)
            .first()
        )

    def create(self, owner_id: UUID, data: dict) -> FollowUpRecord:
        item = FollowUpRecord(owner_id=owner_id, **data)
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def update(self, item: FollowUpRecord, updates: dict) -> FollowUpRecord:
        for k, v in updates.items():
            setattr(item, k, v)
        item.updated_at = datetime.now(UTC)
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def delete(self, item: FollowUpRecord) -> None:
        self.db.delete(item)
        self.db.commit()


class DiaryRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_by_owner(
        self,
        owner_id: UUID,
        farm_id: UUID | None = None,
        crop_id: UUID | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> list[FarmDiary]:
        q = self.db.query(FarmDiary).filter(FarmDiary.owner_id == owner_id)
        if farm_id is not None:
            q = q.filter(FarmDiary.farm_id == farm_id)
        if crop_id is not None:
            q = q.filter(FarmDiary.crop_id == crop_id)
        if date_from is not None:
            q = q.filter(FarmDiary.activity_date >= date_from)
        if date_to is not None:
            q = q.filter(FarmDiary.activity_date <= date_to)
        return q.order_by(FarmDiary.activity_date.desc(), FarmDiary.created_at.desc()).all()

    def get_by_id_and_owner(self, entry_id: UUID, owner_id: UUID) -> FarmDiary | None:
        return (
            self.db.query(FarmDiary)
            .filter(FarmDiary.id == entry_id, FarmDiary.owner_id == owner_id)
            .first()
        )

    def create(self, owner_id: UUID, data: dict) -> FarmDiary:
        item = FarmDiary(owner_id=owner_id, **data)
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def update(self, item: FarmDiary, updates: dict) -> FarmDiary:
        for k, v in updates.items():
            setattr(item, k, v)
        item.updated_at = datetime.now(UTC)
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def delete(self, item: FarmDiary) -> None:
        self.db.delete(item)
        self.db.commit()


class ExpenseRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_by_owner(
        self,
        owner_id: UUID,
        farm_id: UUID | None = None,
        crop_id: UUID | None = None,
        category: str | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
    ) -> list[Expense]:
        q = self.db.query(Expense).filter(Expense.owner_id == owner_id)
        if farm_id is not None:
            q = q.filter(Expense.farm_id == farm_id)
        if crop_id is not None:
            q = q.filter(Expense.crop_id == crop_id)
        if category is not None:
            q = q.filter(Expense.category == category)
        if date_from is not None:
            q = q.filter(Expense.expense_date >= date_from)
        if date_to is not None:
            q = q.filter(Expense.expense_date <= date_to)
        return q.order_by(Expense.expense_date.desc(), Expense.created_at.desc()).all()

    def get_by_id_and_owner(self, expense_id: UUID, owner_id: UUID) -> Expense | None:
        return (
            self.db.query(Expense)
            .filter(Expense.id == expense_id, Expense.owner_id == owner_id)
            .first()
        )

    def create(self, owner_id: UUID, data: dict) -> Expense:
        item = Expense(owner_id=owner_id, **data)
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def update(self, item: Expense, updates: dict) -> Expense:
        for k, v in updates.items():
            setattr(item, k, v)
        item.updated_at = datetime.now(UTC)
        self.db.add(item)
        self.db.commit()
        self.db.refresh(item)
        return item

    def delete(self, item: Expense) -> None:
        self.db.delete(item)
        self.db.commit()


class AdvisoryRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def list_approved(self, language: str = "en", crop_name: str | None = None) -> list[dict]:
        q = (
            self.db.query(AdvisoryContent, DiseaseKnowledge)
            .join(DiseaseKnowledge, AdvisoryContent.disease_id == DiseaseKnowledge.id)
            .filter(
                AdvisoryContent.review_status == "approved",
                DiseaseKnowledge.is_published.is_(True),
                AdvisoryContent.language == language,
            )
        )
        if crop_name:
            q = q.filter(DiseaseKnowledge.crop_name.ilike(f"%{crop_name.strip()}%"))
        return [
            {
                "id": adv.id,
                "disease_id": dis.id,
                "crop_name": dis.crop_name,
                "disease_name": dis.disease_name,
                "title": adv.title,
                "symptoms": dis.symptoms,
                "prevention": dis.prevention,
                "content": adv.content,
                "safety_note": adv.safety_note,
                "region": adv.region,
                "source_url": dis.source_url,
                "reviewed_by": dis.reviewed_by,
                "reviewed_at": dis.reviewed_at,
                "review_status": adv.review_status,
                "language": adv.language,
                "updated_at": adv.updated_at,
            }
            for adv, dis in q.all()
        ]

    def get_approved_by_id(self, advisory_id: UUID) -> dict | None:
        row = (
            self.db.query(AdvisoryContent, DiseaseKnowledge)
            .join(DiseaseKnowledge, AdvisoryContent.disease_id == DiseaseKnowledge.id)
            .filter(
                AdvisoryContent.id == advisory_id,
                AdvisoryContent.review_status == "approved",
                DiseaseKnowledge.is_published.is_(True),
            )
            .first()
        )
        if row is None:
            return None
        adv, dis = row
        return {
            "id": adv.id,
            "disease_id": dis.id,
            "crop_name": dis.crop_name,
            "disease_name": dis.disease_name,
            "title": adv.title,
            "symptoms": dis.symptoms,
            "prevention": dis.prevention,
            "content": adv.content,
            "safety_note": adv.safety_note,
            "region": adv.region,
            "source_url": dis.source_url,
            "reviewed_by": dis.reviewed_by,
            "reviewed_at": dis.reviewed_at,
            "review_status": adv.review_status,
            "language": adv.language,
            "updated_at": adv.updated_at,
        }


class ReportsRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def build_overview(
        self, owner_id: UUID, date_from: date | None = None, date_to: date | None = None
    ) -> dict:
        farms = (
            self.db.query(Farm).filter(Farm.owner_id == owner_id, Farm.deleted_at.is_(None)).all()
        )
        plots = (
            self.db.query(Plot).filter(Plot.owner_id == owner_id, Plot.deleted_at.is_(None)).all()
        )
        crops = (
            self.db.query(Crop).filter(Crop.owner_id == owner_id, Crop.deleted_at.is_(None)).all()
        )
        farm_names = {f.id: f.name for f in farms}
        crop_names = {c.id: c.crop_name for c in crops}

        scans_q = self.db.query(ScanReport).filter(
            ScanReport.owner_id == owner_id, ScanReport.deleted_at.is_(None)
        )
        exp_q = self.db.query(Expense).filter(Expense.owner_id == owner_id)
        if date_from is not None:
            dt_from = datetime.combine(date_from, datetime.min.time(), tzinfo=UTC)
            scans_q = scans_q.filter(ScanReport.created_at >= dt_from)
            exp_q = exp_q.filter(Expense.expense_date >= date_from)
        if date_to is not None:
            dt_to = datetime.combine(date_to, datetime.max.time(), tzinfo=UTC)
            scans_q = scans_q.filter(ScanReport.created_at <= dt_to)
            exp_q = exp_q.filter(Expense.expense_date <= date_to)

        scans = scans_q.all()
        expenses = exp_q.all()
        pending_follow_ups = (
            self.db.query(FollowUpRecord)
            .filter(
                FollowUpRecord.owner_id == owner_id,
                FollowUpRecord.observed_status != "resolved",
            )
            .count()
        )

        farm_counts = Counter(farm_names.get(s.farm_id, "Unknown Farm") for s in scans)
        crop_counts = Counter(
            crop_names.get(s.crop_id, "Unassigned") for s in scans if s.crop_id is not None
        )
        exp_by_cat: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
        total_exp = Decimal("0.00")
        for e in expenses:
            exp_by_cat[e.category] += Decimal(str(e.amount))
            total_exp += Decimal(str(e.amount))

        return {
            "total_farms": len(farms),
            "total_plots": len(plots),
            "total_crops": len(crops),
            "total_scans": len(scans),
            "pending_follow_ups": pending_follow_ups,
            "total_expenses": total_exp,
            "currency": "INR",
            "scans_by_farm": [{"label": k, "count": v} for k, v in farm_counts.most_common()],
            "scans_by_crop": [{"label": k, "count": v} for k, v in crop_counts.most_common()],
            "expenses_by_category": [
                {"category": k, "total": v} for k, v in sorted(exp_by_cat.items())
            ],
        }

    def build_expense_report(
        self, owner_id: UUID, date_from: date | None = None, date_to: date | None = None
    ) -> dict:
        q = self.db.query(Expense).filter(Expense.owner_id == owner_id)
        if date_from is not None:
            q = q.filter(Expense.expense_date >= date_from)
        if date_to is not None:
            q = q.filter(Expense.expense_date <= date_to)
        items = q.all()
        by_cat: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
        by_month: dict[str, Decimal] = defaultdict(lambda: Decimal("0.00"))
        total = Decimal("0.00")
        for e in items:
            amt = Decimal(str(e.amount))
            total += amt
            by_cat[e.category] += amt
            by_month[e.expense_date.strftime("%Y-%m")] += amt
        return {
            "total_amount": total,
            "currency": "INR",
            "count": len(items),
            "by_category": [{"category": k, "total": v} for k, v in sorted(by_cat.items())],
            "by_month": [{"category": k, "total": v} for k, v in sorted(by_month.items())],
        }

    def build_crop_timeline(self, crop_id: UUID, owner_id: UUID) -> dict | None:
        crop = (
            self.db.query(Crop)
            .filter(Crop.id == crop_id, Crop.owner_id == owner_id, Crop.deleted_at.is_(None))
            .first()
        )
        if crop is None:
            return None
        plot = self.db.query(Plot).filter(Plot.id == crop.plot_id).first()

        scans = (
            self.db.query(ScanReport)
            .filter(
                ScanReport.owner_id == owner_id,
                ScanReport.crop_id == crop_id,
                ScanReport.deleted_at.is_(None),
            )
            .all()
        )
        follow_ups = (
            self.db.query(FollowUpRecord)
            .filter(FollowUpRecord.owner_id == owner_id, FollowUpRecord.crop_id == crop_id)
            .all()
        )
        diary = (
            self.db.query(FarmDiary)
            .filter(FarmDiary.owner_id == owner_id, FarmDiary.crop_id == crop_id)
            .all()
        )
        expenses = (
            self.db.query(Expense)
            .filter(Expense.owner_id == owner_id, Expense.crop_id == crop_id)
            .all()
        )

        events: list[dict] = [
            {
                "event_type": "crop_added",
                "title": f"Crop added: {crop.crop_name}",
                "timestamp": crop.created_at,
                "description": crop.variety or crop.current_stage,
                "record_id": crop.id,
            }
        ]
        for s in scans:
            events.append(
                {
                    "event_type": "scan",
                    "title": f"AI Scan: {s.predicted_issue.replace('_', ' ')}",
                    "timestamp": s.created_at,
                    "description": f"Model {s.model_version} ({s.review_status})",
                    "record_id": s.id,
                }
            )
        for f in follow_ups:
            events.append(
                {
                    "event_type": "follow_up",
                    "title": f"Follow-up ({f.observed_status})",
                    "timestamp": f.created_at,
                    "description": f.notes,
                    "record_id": f.id,
                }
            )
        for d in diary:
            events.append(
                {
                    "event_type": "diary",
                    "title": f"Diary: {d.activity_type}",
                    "timestamp": datetime.combine(d.activity_date, datetime.min.time(), tzinfo=UTC),
                    "description": d.notes,
                    "record_id": d.id,
                }
            )
        total_exp = Decimal("0.00")
        for e in expenses:
            total_exp += Decimal(str(e.amount))
            events.append(
                {
                    "event_type": "expense",
                    "title": f"Expense: {e.category} ({e.amount} {e.currency})",
                    "timestamp": datetime.combine(e.expense_date, datetime.min.time(), tzinfo=UTC),
                    "description": e.notes,
                    "record_id": e.id,
                }
            )

        events.sort(key=lambda ev: ev["timestamp"], reverse=True)
        return {
            "crop_id": crop.id,
            "crop_name": crop.crop_name,
            "variety": crop.variety,
            "status": crop.status,
            "sowing_date": crop.sowing_date,
            "plot_id": crop.plot_id,
            "farm_id": plot.farm_id if plot else None,
            "total_scans": len(scans),
            "total_follow_ups": len(follow_ups),
            "total_diary_entries": len(diary),
            "total_expenses": total_exp,
            "events": events,
        }
