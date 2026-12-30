-- =============================================================================
-- CropDoctor AI — Migration 0001: Initial Core Schema
-- =============================================================================
-- Source of truth: CropDoctor_AI_Complete_Project_Plan.pdf (Section 11)
-- Target engine:   Supabase PostgreSQL (PostgreSQL 15+)
--
-- Security notes:
--   - Passwords are NEVER stored in application tables; Supabase Auth manages
--     credentials in auth.users.
--   - Run 0002_rls_policies.sql immediately after this migration to enable
--     Row Level Security on every table.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- Shared trigger function to maintain updated_at timestamps
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = timezone('utc', now());
    RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. Farmer Profiles (1:1 with auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id                 UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name          TEXT NOT NULL,
    phone              TEXT,
    preferred_language TEXT NOT NULL DEFAULT 'en'
                       CHECK (preferred_language IN ('en', 'hi', 'mr')),
    role               TEXT NOT NULL DEFAULT 'farmer'
                       CHECK (role IN ('farmer', 'super_admin')),
    district           TEXT,
    state              TEXT,
    is_active          BOOLEAN NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles(role);
CREATE INDEX IF NOT EXISTS idx_profiles_state_district ON public.profiles(state, district);

CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Farms
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.farms (
    id                   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id             UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name                 TEXT NOT NULL,
    village              TEXT,
    district             TEXT,
    state                TEXT,
    -- Privacy: store approximate/regional text only; avoid exact GPS coordinates
    approximate_location TEXT,
    area                 NUMERIC(10, 2) CHECK (area IS NULL OR area >= 0),
    area_unit            TEXT NOT NULL DEFAULT 'acre'
                         CHECK (area_unit IN ('acre', 'hectare', 'guntha', 'bigha', 'sqft')),
    deleted_at           TIMESTAMPTZ,
    created_at           TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_farms_owner_id ON public.farms(owner_id);
CREATE INDEX IF NOT EXISTS idx_farms_created_at ON public.farms(created_at DESC);

CREATE TRIGGER trg_farms_updated_at
    BEFORE UPDATE ON public.farms
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 3. Plots (fields within a farm)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.plots (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farm_id         UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    owner_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    name            TEXT NOT NULL,
    area            NUMERIC(10, 2) CHECK (area IS NULL OR area >= 0),
    area_unit       TEXT NOT NULL DEFAULT 'acre'
                    CHECK (area_unit IN ('acre', 'hectare', 'guntha', 'bigha', 'sqft')),
    soil_type       TEXT,
    irrigation_type TEXT,
    deleted_at      TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_plots_farm_id ON public.plots(farm_id);
CREATE INDEX IF NOT EXISTS idx_plots_owner_id ON public.plots(owner_id);

CREATE TRIGGER trg_plots_updated_at
    BEFORE UPDATE ON public.plots
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. Crops (planted on a plot)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.crops (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    plot_id       UUID NOT NULL REFERENCES public.plots(id) ON DELETE CASCADE,
    owner_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    crop_name     TEXT NOT NULL,
    variety       TEXT,
    sowing_date   DATE,
    current_stage TEXT,
    status        TEXT NOT NULL DEFAULT 'active'
                  CHECK (status IN ('planned', 'active', 'harvested', 'archived')),
    deleted_at    TIMESTAMPTZ,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_crops_plot_id ON public.crops(plot_id);
CREATE INDEX IF NOT EXISTS idx_crops_owner_id ON public.crops(owner_id);
CREATE INDEX IF NOT EXISTS idx_crops_status ON public.crops(status);

CREATE TRIGGER trg_crops_updated_at
    BEFORE UPDATE ON public.crops
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Disease Knowledge (curated & multilingual; public when published)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.disease_knowledge (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    crop_name    TEXT NOT NULL,
    disease_name TEXT NOT NULL,
    symptoms     TEXT NOT NULL,
    prevention   TEXT,
    advisory     TEXT,
    source_url   TEXT,
    reviewed_by  TEXT,
    reviewed_at  TIMESTAMPTZ,
    language     TEXT NOT NULL DEFAULT 'en'
                 CHECK (language IN ('en', 'hi', 'mr')),
    is_published BOOLEAN NOT NULL DEFAULT FALSE,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE (crop_name, disease_name, language)
);

CREATE INDEX IF NOT EXISTS idx_disease_knowledge_crop_lang
    ON public.disease_knowledge(crop_name, language);
CREATE INDEX IF NOT EXISTS idx_disease_knowledge_published
    ON public.disease_knowledge(is_published);

CREATE TRIGGER trg_disease_knowledge_updated_at
    BEFORE UPDATE ON public.disease_knowledge
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 6. Advisory Content (reviewed, safe guidance linked to disease knowledge)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.advisory_content (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    disease_id    UUID NOT NULL REFERENCES public.disease_knowledge(id) ON DELETE CASCADE,
    language      TEXT NOT NULL DEFAULT 'en'
                  CHECK (language IN ('en', 'hi', 'mr')),
    title         TEXT NOT NULL,
    content       TEXT NOT NULL,
    safety_note   TEXT,
    region        TEXT,
    review_status TEXT NOT NULL DEFAULT 'draft'
                  CHECK (review_status IN ('draft', 'under_review', 'approved', 'archived')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_advisory_content_disease_lang
    ON public.advisory_content(disease_id, language);
CREATE INDEX IF NOT EXISTS idx_advisory_content_review_status
    ON public.advisory_content(review_status);

CREATE TRIGGER trg_advisory_content_updated_at
    BEFORE UPDATE ON public.advisory_content
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 7. Scan Reports (core Digital Farm Health Record entry)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.scan_reports (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id         UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    farm_id          UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    plot_id          UUID REFERENCES public.plots(id) ON DELETE SET NULL,
    crop_id          UUID REFERENCES public.crops(id) ON DELETE SET NULL,
    disease_id       UUID REFERENCES public.disease_knowledge(id) ON DELETE SET NULL,
    -- Client-generated idempotency key for safe offline retries
    client_record_id UUID,
    -- Private Supabase Storage path (never a public URL)
    image_path       TEXT NOT NULL,
    predicted_issue  TEXT NOT NULL,
    -- Note: classifier confidence is NOT a calibrated disease probability
    confidence       NUMERIC(5, 4) CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    model_version    TEXT NOT NULL,
    is_low_confidence BOOLEAN NOT NULL DEFAULT FALSE,
    review_status    TEXT NOT NULL DEFAULT 'unreviewed'
                     CHECK (review_status IN ('unreviewed', 'pending_review', 'reviewed', 'flagged', 'dismissed')),
    farmer_notes     TEXT,
    admin_notes      TEXT,
    inference_meta   JSONB NOT NULL DEFAULT '{}'::jsonb,
    deleted_at       TIMESTAMPTZ,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE (owner_id, client_record_id)
);

CREATE INDEX IF NOT EXISTS idx_scan_reports_owner_id ON public.scan_reports(owner_id);
CREATE INDEX IF NOT EXISTS idx_scan_reports_farm_id ON public.scan_reports(farm_id);
CREATE INDEX IF NOT EXISTS idx_scan_reports_crop_id ON public.scan_reports(crop_id);
CREATE INDEX IF NOT EXISTS idx_scan_reports_review_status ON public.scan_reports(review_status);
CREATE INDEX IF NOT EXISTS idx_scan_reports_created_at ON public.scan_reports(created_at DESC);

CREATE TRIGGER trg_scan_reports_updated_at
    BEFORE UPDATE ON public.scan_reports
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 8. Scan Feedback
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.scan_feedback (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scan_id       UUID NOT NULL REFERENCES public.scan_reports(id) ON DELETE CASCADE,
    user_id       UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    feedback_type TEXT NOT NULL
                  CHECK (feedback_type IN ('helpful', 'inaccurate', 'unclear', 'poor_image', 'other')),
    comment       TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_scan_feedback_scan_id ON public.scan_feedback(scan_id);
CREATE INDEX IF NOT EXISTS idx_scan_feedback_user_id ON public.scan_feedback(user_id);

-- -----------------------------------------------------------------------------
-- 9. Follow-up Records (before-and-after crop health timeline)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.follow_up_records (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    crop_id         UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    scan_id         UUID REFERENCES public.scan_reports(id) ON DELETE SET NULL,
    image_path      TEXT,
    notes           TEXT,
    observed_status TEXT NOT NULL DEFAULT 'monitoring'
                    CHECK (observed_status IN ('improving', 'unchanged', 'worsening', 'resolved', 'monitoring')),
    created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_follow_up_owner_id ON public.follow_up_records(owner_id);
CREATE INDEX IF NOT EXISTS idx_follow_up_crop_id ON public.follow_up_records(crop_id);
CREATE INDEX IF NOT EXISTS idx_follow_up_scan_id ON public.follow_up_records(scan_id);
CREATE INDEX IF NOT EXISTS idx_follow_up_created_at ON public.follow_up_records(created_at DESC);

CREATE TRIGGER trg_follow_up_records_updated_at
    BEFORE UPDATE ON public.follow_up_records
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 10. Farming Diary (Phase 2 expanded, schema included in Phase 1)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.farm_diary (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id      UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    farm_id       UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    plot_id       UUID REFERENCES public.plots(id) ON DELETE SET NULL,
    crop_id       UUID REFERENCES public.crops(id) ON DELETE SET NULL,
    activity_type TEXT NOT NULL,
    notes         TEXT,
    activity_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_farm_diary_owner_id ON public.farm_diary(owner_id);
CREATE INDEX IF NOT EXISTS idx_farm_diary_farm_id ON public.farm_diary(farm_id);
CREATE INDEX IF NOT EXISTS idx_farm_diary_crop_id ON public.farm_diary(crop_id);
CREATE INDEX IF NOT EXISTS idx_farm_diary_date ON public.farm_diary(activity_date DESC);

CREATE TRIGGER trg_farm_diary_updated_at
    BEFORE UPDATE ON public.farm_diary
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 11. Expenses
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.expenses (
    id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id     UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    farm_id      UUID NOT NULL REFERENCES public.farms(id) ON DELETE CASCADE,
    crop_id      UUID REFERENCES public.crops(id) ON DELETE SET NULL,
    category     TEXT NOT NULL,
    amount       NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
    currency     TEXT NOT NULL DEFAULT 'INR' CHECK (char_length(currency) = 3),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes        TEXT,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_expenses_owner_id ON public.expenses(owner_id);
CREATE INDEX IF NOT EXISTS idx_expenses_farm_id ON public.expenses(farm_id);
CREATE INDEX IF NOT EXISTS idx_expenses_crop_id ON public.expenses(crop_id);
CREATE INDEX IF NOT EXISTS idx_expenses_date ON public.expenses(expense_date DESC);

CREATE TRIGGER trg_expenses_updated_at
    BEFORE UPDATE ON public.expenses
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 12. Sync Queue (server mirror / diagnostics for offline Android uploads)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.sync_queue (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id        UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    local_record_id UUID NOT NULL,
    record_type     TEXT NOT NULL
                    CHECK (record_type IN ('farm', 'plot', 'crop', 'scan_report', 'follow_up', 'farm_diary', 'expense')),
    payload         JSONB NOT NULL DEFAULT '{}'::jsonb,
    status          TEXT NOT NULL DEFAULT 'waiting_to_upload'
                    CHECK (status IN ('saved_on_device', 'waiting_to_upload', 'uploading', 'synced', 'failed')),
    retry_count     INTEGER NOT NULL DEFAULT 0 CHECK (retry_count >= 0),
    last_error      TEXT,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE (owner_id, local_record_id)
);

CREATE INDEX IF NOT EXISTS idx_sync_queue_owner_status ON public.sync_queue(owner_id, status);
CREATE INDEX IF NOT EXISTS idx_sync_queue_created_at ON public.sync_queue(created_at DESC);

CREATE TRIGGER trg_sync_queue_updated_at
    BEFORE UPDATE ON public.sync_queue
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 13. Blog Posts (Public Website CMS, multilingual & SEO-ready)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.blog_posts (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug             TEXT NOT NULL,
    language         TEXT NOT NULL DEFAULT 'en'
                     CHECK (language IN ('en', 'hi', 'mr')),
    title            TEXT NOT NULL,
    summary          TEXT,
    body             TEXT NOT NULL,
    cover_image      TEXT,
    status           TEXT NOT NULL DEFAULT 'draft'
                     CHECK (status IN ('draft', 'published', 'archived')),
    published_at     TIMESTAMPTZ,
    seo_title        TEXT,
    meta_description TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    UNIQUE (slug, language)
);

CREATE INDEX IF NOT EXISTS idx_blog_posts_status_lang ON public.blog_posts(status, language);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published_at ON public.blog_posts(published_at DESC);

CREATE TRIGGER trg_blog_posts_updated_at
    BEFORE UPDATE ON public.blog_posts
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 14. Admin Audit Logs (append-only security trail)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_audit_log (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    admin_id    UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    action      TEXT NOT NULL,
    target_type TEXT NOT NULL,
    target_id   UUID,
    metadata    JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_log_admin_id ON public.admin_audit_log(admin_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_target ON public.admin_audit_log(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_created_at ON public.admin_audit_log(created_at DESC);
