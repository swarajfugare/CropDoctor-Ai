"""Repository for scan reports, scan feedback, and reviewed knowledge lookups."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.db.models import AdvisoryContent, DiseaseKnowledge, ScanFeedback, ScanReport


class ScanRepository:
    def __init__(self, db: Session) -> None:
        self.db = db

    def get_by_client_record_id(self, owner_id: UUID, client_record_id: UUID) -> ScanReport | None:
        return (
            self.db.query(ScanReport)
            .filter(
                ScanReport.owner_id == owner_id,
                ScanReport.client_record_id == client_record_id,
                ScanReport.deleted_at.is_(None),
            )
            .first()
        )

    def create_scan(self, data: dict) -> ScanReport:
        scan = ScanReport(**data)
        self.db.add(scan)
        self.db.commit()
        self.db.refresh(scan)
        return scan

    def list_scans(
        self,
        owner_id: UUID,
        farm_id: UUID | None = None,
        plot_id: UUID | None = None,
        crop_id: UUID | None = None,
        limit: int = 50,
    ) -> list[ScanReport]:
        query = self.db.query(ScanReport).filter(
            ScanReport.owner_id == owner_id,
            ScanReport.deleted_at.is_(None),
        )
        if farm_id is not None:
            query = query.filter(ScanReport.farm_id == farm_id)
        if plot_id is not None:
            query = query.filter(ScanReport.plot_id == plot_id)
        if crop_id is not None:
            query = query.filter(ScanReport.crop_id == crop_id)
        return query.order_by(ScanReport.created_at.desc()).limit(limit).all()

    def get_by_id_and_owner(self, scan_id: UUID, owner_id: UUID) -> ScanReport | None:
        return (
            self.db.query(ScanReport)
            .filter(
                ScanReport.id == scan_id,
                ScanReport.owner_id == owner_id,
                ScanReport.deleted_at.is_(None),
            )
            .first()
        )

    def create_feedback(
        self,
        scan_id: UUID,
        user_id: UUID,
        feedback_type: str,
        comment: str | None,
    ) -> ScanFeedback:
        fb = ScanFeedback(
            scan_id=scan_id,
            user_id=user_id,
            feedback_type=feedback_type,
            comment=comment,
            created_at=datetime.now(UTC),
        )
        self.db.add(fb)
        self.db.commit()
        self.db.refresh(fb)
        return fb

    def find_published_knowledge(
        self,
        predicted_issue: str,
        language: str = "en",
    ) -> tuple[DiseaseKnowledge | None, AdvisoryContent | None]:
        """Lookup published disease knowledge and approved advisory (fallback to 'en')."""
        normalized = predicted_issue.replace("_", " ").strip().lower()
        for lang in (language, "en"):
            entry = (
                self.db.query(DiseaseKnowledge)
                .filter(
                    DiseaseKnowledge.is_published.is_(True),
                    DiseaseKnowledge.language == lang,
                )
                .all()
            )
            match = next(
                (
                    item
                    for item in entry
                    if item.disease_name.lower() in normalized
                    or normalized in f"{item.crop_name} {item.disease_name}".lower()
                ),
                None,
            )
            if match is not None:
                advisory = (
                    self.db.query(AdvisoryContent)
                    .filter(
                        AdvisoryContent.disease_id == match.id,
                        AdvisoryContent.review_status == "approved",
                        AdvisoryContent.language == lang,
                    )
                    .first()
                )
                return match, advisory
        return None, None
