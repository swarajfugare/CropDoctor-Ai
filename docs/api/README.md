# CropDoctor AI — REST API Contract Structure

> **Base path:** `/api/v1`
> **Owner service:** `services/backend` (FastAPI)
> **Live OpenAPI:** Generated automatically by FastAPI at `/docs` and `/openapi.json` once Phase 2 is implemented.

## Authentication & Error Conventions

- Protected endpoints require `Authorization: Bearer <supabase_access_jwt>`.
- Public read-only endpoints (`/health`, `/knowledge/*`, `/blog/*`) do not require authentication.
- Admin endpoints (`/admin/*`) require a valid JWT whose `profiles.role = 'super_admin'` and `is_active = true`, verified server-side.
- Offline-capable `POST` endpoints accept an optional client-generated UUID (`client_record_id`) for idempotency.

Standard error shape:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable description",
    "request_id": "req-uuid"
  }
}
```

## Planned Endpoint Groups

| Group | Prefix | Access | Description |
|---|---|---|---|
| System | `GET /api/v1/health` | Public | Liveness and dependency readiness |
| Profile | `/api/v1/profile` | Farmer / Admin | View/update profile, language (`en`/`hi`/`mr`), data export/delete request |
| Farms | `/api/v1/farms` | Farmer (own) | CRUD farmer's farms |
| Plots | `/api/v1/farms/{farm_id}/plots`, `/api/v1/plots/{id}` | Farmer (own) | CRUD plots within a farm |
| Crops | `/api/v1/plots/{plot_id}/crops`, `/api/v1/crops/{id}` | Farmer (own) | CRUD crops on a plot |
| Scans | `/api/v1/scans` | Farmer (own) | Submit leaf scan image, list/filter history, view detail with signed image URL |
| Feedback | `/api/v1/scans/{scan_id}/feedback` | Farmer (own) | Submit scan accuracy/clarity feedback |
| Follow-ups | `/api/v1/crops/{crop_id}/follow-ups` | Farmer (own) | Add and list crop-health timeline follow-ups |
| Sync | `POST /api/v1/sync/batch` | Farmer (own) | Idempotent sync for queued offline records |
| Diary & Expenses | `/api/v1/diary`, `/api/v1/expenses` | Farmer (own) | Activity log and expense records (Phase 2) |
| Knowledge | `GET /api/v1/knowledge/diseases` | Public | Published disease knowledge & approved advisories (`?lang=en\|hi\|mr`) |
| Blog | `GET /api/v1/blog/posts` | Public | Published educational articles & metadata (`?lang=en\|hi\|mr`) |
| Admin | `/api/v1/admin/*` | Super Admin only | Dashboard stats, farmer lookup, scan review, knowledge/advisory CRUD, blog CMS, audit log |

## AI Scan Response Contract (Safety Fields)

Every scan response must include:
- `predicted_issue` (`string`) — or `unable_to_identify_reliably` when abstaining.
- `confidence` (`number | null`, `0.0–1.0`) — labeled in UI as model confidence, *not* disease probability.
- `is_low_confidence` (`boolean`)
- `model_version` (`string`)
- `is_dev_adapter` (`boolean`) — must be `true` whenever a development adapter is active.
- `limitations` (`string`) — honest caveat and expert referral guidance.
- `signed_image_url` (`string`) — short-lived signed URL to the private scan image.
- `advisory` (`object | null`) — reviewed guidance with `source_url` and `reviewed_at` if available.
