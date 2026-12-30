-- =============================================================================
-- CropDoctor AI — PROPOSAL ONLY: Migration 0005 (NOT APPLIED)
-- Optional dedicated human-review columns for scan_reports & causes for diseases
-- =============================================================================
-- DO NOT RUN AUTOMATICALLY. Review and approve before executing in Supabase.
--
-- Current Phase 6.3 stores immutable human review records in `admin_audit_log`
-- (target_type='scan_report', target_id=scan_id) and updates only
-- `scan_reports.review_status` and `scan_reports.admin_notes`, preserving
-- `predicted_issue`, `confidence`, and `model_version` untouched.
--
-- Apply this migration later ONLY if you want indexed relational columns on
-- `scan_reports` for direct SQL reporting without joining `admin_audit_log`.
-- =============================================================================

ALTER TABLE public.scan_reports
    ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS reviewed_classification TEXT,
    ADD COLUMN IF NOT EXISTS review_action TEXT
        CHECK (
            review_action IS NULL OR review_action IN (
                'confirm_prediction',
                'correct_classification',
                'mark_inconclusive',
                'flag_poor_quality',
                'request_rescan'
            )
        );

CREATE INDEX IF NOT EXISTS idx_scan_reports_reviewed_at
    ON public.scan_reports(reviewed_at DESC)
    WHERE reviewed_at IS NOT NULL;

ALTER TABLE public.disease_knowledge
    ADD COLUMN IF NOT EXISTS causes TEXT;
