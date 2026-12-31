-- Phase: Performance Indexes for Public Content, Farmer Lists, and Admin Analytics
-- Safe, additive, idempotent indexes only.

CREATE INDEX IF NOT EXISTS idx_disease_knowledge_pub_lang_updated
    ON public.disease_knowledge(is_published, language, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_advisory_content_status_lang_updated
    ON public.advisory_content(review_status, language, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_blog_posts_status_lang_pub
    ON public.blog_posts(status, language, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_announcements_status_lang_pub
    ON public.announcements(status, language, published_at DESC);

CREATE INDEX IF NOT EXISTS idx_scan_reports_owner_created_active
    ON public.scan_reports(owner_id, created_at DESC)
    WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_farms_owner_created_active
    ON public.farms(owner_id, created_at DESC)
    WHERE deleted_at IS NULL;
