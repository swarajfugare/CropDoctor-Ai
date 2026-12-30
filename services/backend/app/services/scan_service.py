"""Domain service for crop disease scan analysis, history, and feedback."""

from __future__ import annotations

from decimal import Decimal
from uuid import UUID, uuid4

from app.core.config import Settings
from app.core.errors import AppError, NotFoundError
from app.repositories.crop_repo import CropRepository
from app.repositories.farm_repo import FarmRepository
from app.repositories.plot_repo import PlotRepository
from app.repositories.scan_repo import ScanRepository
from app.schemas.scan import (
    DiseaseAdvisorySchema,
    ImageQualitySchema,
    ScanFeedbackCreate,
    ScanReportResponse,
)
from app.services.ai_adapter import CropDiseaseAIAdapter
from app.services.storage_service import SupabaseStorageService

_MIME_TO_EXT = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


def _has_valid_image_magic_bytes(data: bytes, content_type: str) -> bool:
    if content_type == "image/jpeg":
        return data.startswith(b"\xff\xd8\xff")
    if content_type == "image/png":
        return data.startswith(b"\x89PNG\r\n\x1a\n")
    if content_type == "image/webp":
        return len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WEBP"
    return False


class ScanService:
    def __init__(
        self,
        scan_repo: ScanRepository,
        farm_repo: FarmRepository,
        plot_repo: PlotRepository,
        crop_repo: CropRepository,
        storage: SupabaseStorageService,
        ai_adapter: CropDiseaseAIAdapter,
        settings: Settings,
    ) -> None:
        self.scan_repo = scan_repo
        self.farm_repo = farm_repo
        self.plot_repo = plot_repo
        self.crop_repo = crop_repo
        self.storage = storage
        self.ai_adapter = ai_adapter
        self.settings = settings

    async def analyze_and_save(
        self,
        owner_id: UUID,
        farm_id: UUID,
        plot_id: UUID | None,
        crop_id: UUID | None,
        image_bytes: bytes,
        content_type: str,
        client_record_id: UUID | None = None,
        farmer_notes: str | None = None,
        language: str = "en",
    ) -> ScanReportResponse:
        # 1. Verify ownership of farm / plot / crop (never trust client owner_id)
        farm = self.farm_repo.get_by_id_and_owner(farm_id, owner_id)
        if farm is None:
            raise NotFoundError("Farm")

        crop_name: str | None = None
        if plot_id is not None:
            plot = self.plot_repo.get_by_id_and_owner(plot_id, owner_id)
            if plot is None or plot.farm_id != farm_id:
                raise NotFoundError("Plot")
        if crop_id is not None:
            crop = self.crop_repo.get_by_id_and_owner(crop_id, owner_id)
            if crop is None or (plot_id is not None and crop.plot_id != plot_id):
                raise NotFoundError("Crop")
            crop_name = crop.crop_name

        # 2. Idempotency check for safe offline retries
        if client_record_id is not None:
            existing = self.scan_repo.get_by_client_record_id(owner_id, client_record_id)
            if existing is not None:
                return await self._to_response(existing, language=language, crop_name=crop_name)

        # 3. File type, magic bytes & size validation
        normalized_mime = (content_type or "").lower().split(";")[0].strip()
        if normalized_mime not in self.settings.allowed_image_types_list:
            raise AppError(
                status_code=415,
                code="UNSUPPORTED_IMAGE_TYPE",
                message="Unsupported image format. Upload JPEG, PNG, or WebP.",
            )

        max_bytes = self.settings.max_upload_size_mb * 1024 * 1024
        if not image_bytes or len(image_bytes) > max_bytes:
            raise AppError(
                status_code=413,
                code="INVALID_IMAGE_SIZE",
                message=(
                    f"Image must be non-empty and at most {self.settings.max_upload_size_mb} MB."
                ),
            )

        if not _has_valid_image_magic_bytes(image_bytes, normalized_mime):
            raise AppError(
                status_code=400,
                code="INVALID_IMAGE_CONTENT",
                message="Uploaded file content does not match the declared image type.",
            )

        # 4. Run real OpenCV quality gate + model inference (honest abstention when untrained)
        result = self.ai_adapter.analyze(image_bytes)

        # 5. Store image privately under <owner_id>/<scan_id>.<ext>
        scan_id = uuid4()
        ext = _MIME_TO_EXT.get(normalized_mime, "jpg")
        object_path = f"{owner_id}/{scan_id}.{ext}"
        uploaded = await self.storage.upload_private_image(
            object_path, image_bytes, normalized_mime
        )

        # 6. Lookup reviewed knowledge only if confident & published
        disease_entry = None
        advisory_entry = None
        if not result["is_low_confidence"]:
            disease_entry, advisory_entry = self.scan_repo.find_published_knowledge(
                result["predicted_issue"], language=language
            )

        confidence_val = (
            Decimal(str(round(result["confidence"], 4)))
            if result["confidence"] is not None
            else None
        )
        inference_meta = {
            "model_ready": result["model_ready"],
            "limitations": result["limitations"],
            "quality": result["quality"],
            "top_predictions": result["top_predictions"],
            "storage_uploaded": uploaded,
        }

        scan = self.scan_repo.create_scan(
            {
                "id": scan_id,
                "owner_id": owner_id,
                "farm_id": farm_id,
                "plot_id": plot_id,
                "crop_id": crop_id,
                "disease_id": disease_entry.id if disease_entry else None,
                "client_record_id": client_record_id,
                "image_path": object_path,
                "predicted_issue": result["predicted_issue"],
                "confidence": confidence_val,
                "model_version": result["model_version"],
                "is_low_confidence": result["is_low_confidence"],
                "review_status": "pending_review" if result["is_low_confidence"] else "unreviewed",
                "farmer_notes": farmer_notes.strip() if farmer_notes else None,
                "inference_meta": inference_meta,
            }
        )
        return await self._to_response(
            scan,
            language=language,
            crop_name=crop_name,
            disease_entry=disease_entry,
            advisory_entry=advisory_entry,
        )

    async def list_scans(
        self,
        owner_id: UUID,
        farm_id: UUID | None = None,
        plot_id: UUID | None = None,
        crop_id: UUID | None = None,
        language: str = "en",
    ) -> list[ScanReportResponse]:
        scans = self.scan_repo.list_scans(
            owner_id, farm_id=farm_id, plot_id=plot_id, crop_id=crop_id
        )
        return [await self._to_response(s, language=language) for s in scans]

    async def get_scan(
        self, scan_id: UUID, owner_id: UUID, language: str = "en"
    ) -> ScanReportResponse:
        scan = self.scan_repo.get_by_id_and_owner(scan_id, owner_id)
        if scan is None:
            raise NotFoundError("Scan report")
        return await self._to_response(scan, language=language)

    def submit_feedback(self, scan_id: UUID, owner_id: UUID, payload: ScanFeedbackCreate):
        scan = self.scan_repo.get_by_id_and_owner(scan_id, owner_id)
        if scan is None:
            raise NotFoundError("Scan report")
        return self.scan_repo.create_feedback(
            scan_id=scan_id,
            user_id=owner_id,
            feedback_type=payload.feedback_type,
            comment=payload.comment,
        )

    async def _to_response(
        self,
        scan,
        language: str = "en",
        crop_name: str | None = None,
        disease_entry=None,
        advisory_entry=None,
    ) -> ScanReportResponse:
        meta = scan.inference_meta or {}
        if disease_entry is None and not scan.is_low_confidence:
            disease_entry, advisory_entry = self.scan_repo.find_published_knowledge(
                scan.predicted_issue, language=language
            )

        if crop_name is None and scan.crop_id is not None:
            crop = self.crop_repo.get_by_id_and_owner(scan.crop_id, scan.owner_id)
            crop_name = crop.crop_name if crop else None

        signed_url = (
            await self.storage.create_signed_url(scan.image_path)
            if meta.get("storage_uploaded", True)
            else None
        )

        advisory_schema = None
        if disease_entry is not None:
            advisory_schema = DiseaseAdvisorySchema(
                disease_id=disease_entry.id,
                crop_name=disease_entry.crop_name,
                disease_name=disease_entry.disease_name,
                symptoms=disease_entry.symptoms,
                prevention=disease_entry.prevention,
                advisory=advisory_entry.content if advisory_entry else disease_entry.advisory,
                safety_note=advisory_entry.safety_note if advisory_entry else None,
                source_url=disease_entry.source_url,
                reviewed_by=disease_entry.reviewed_by,
                reviewed_at=disease_entry.reviewed_at,
                language=disease_entry.language,
            )

        quality_data = meta.get("quality")
        return ScanReportResponse(
            id=scan.id,
            owner_id=scan.owner_id,
            farm_id=scan.farm_id,
            plot_id=scan.plot_id,
            crop_id=scan.crop_id,
            crop_name=crop_name,
            predicted_issue=scan.predicted_issue,
            confidence=scan.confidence,
            is_low_confidence=scan.is_low_confidence,
            model_ready=bool(meta.get("model_ready", False)),
            model_version=scan.model_version,
            review_status=scan.review_status,
            limitations=meta.get(
                "limitations",
                "AI screening is decision support, not a guaranteed diagnosis.",
            ),
            farmer_notes=scan.farmer_notes,
            signed_image_url=signed_url,
            image_path=scan.image_path,
            quality=ImageQualitySchema(**quality_data) if quality_data else None,
            top_predictions=meta.get("top_predictions", []),
            advisory=advisory_schema,
            created_at=scan.created_at,
        )
