-- Phase: Contact Messages & Announcements Persistence
-- Safe, additive, backward-compatible migration preserving all RLS policies.

CREATE TABLE IF NOT EXISTS public.contact_messages (
    id                        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name                      TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
    email                     TEXT NOT NULL CHECK (char_length(trim(email)) BETWEEN 5 AND 160),
    mobile_number             TEXT,
    subject                   TEXT NOT NULL CHECK (char_length(trim(subject)) BETWEEN 2 AND 160),
    message                   TEXT NOT NULL CHECK (char_length(trim(message)) BETWEEN 10 AND 4000),
    category                  TEXT NOT NULL DEFAULT 'general'
                              CHECK (category IN ('general', 'technical', 'feedback', 'collaboration')),
    language                  TEXT NOT NULL DEFAULT 'mr'
                              CHECK (language IN ('en', 'hi', 'mr')),
    status                    TEXT NOT NULL DEFAULT 'new'
                              CHECK (status IN ('new', 'in_progress', 'resolved', 'spam')),
    is_read                   BOOLEAN NOT NULL DEFAULT FALSE,
    admin_notes               TEXT,
    dedupe_hash               TEXT,
    email_notification_status TEXT NOT NULL DEFAULT 'pending',
    created_at                TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at                TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at
    ON public.contact_messages(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_messages_status
    ON public.contact_messages(status);
CREATE INDEX IF NOT EXISTS idx_contact_messages_is_read
    ON public.contact_messages(is_read);
CREATE INDEX IF NOT EXISTS idx_contact_messages_dedupe_hash
    ON public.contact_messages(dedupe_hash);

CREATE TRIGGER trg_contact_messages_updated_at
    BEFORE UPDATE ON public.contact_messages
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "contact_messages_public_insert" ON public.contact_messages;
CREATE POLICY "contact_messages_public_insert"
    ON public.contact_messages FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "contact_messages_super_admin_all" ON public.contact_messages;
CREATE POLICY "contact_messages_super_admin_all"
    ON public.contact_messages FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

GRANT INSERT ON TABLE public.contact_messages TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON TABLE public.contact_messages TO authenticated;

-- ============================================================
-- Announcements
-- ============================================================

CREATE TABLE IF NOT EXISTS public.announcements (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug              TEXT NOT NULL,
    title             TEXT NOT NULL,
    short_description TEXT NOT NULL,
    full_description  TEXT NOT NULL,
    category          TEXT NOT NULL DEFAULT 'platform_update',
    featured_image    TEXT,
    language          TEXT NOT NULL DEFAULT 'mr'
                      CHECK (language IN ('en', 'hi', 'mr')),
    priority          TEXT NOT NULL DEFAULT 'normal'
                      CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    status            TEXT NOT NULL DEFAULT 'draft'
                      CHECK (status IN ('draft', 'published', 'archived')),
    cta_text          TEXT,
    cta_url           TEXT,
    start_date        TIMESTAMPTZ,
    end_date          TIMESTAMPTZ,
    published_at      TIMESTAMPTZ,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (slug, language)
);

CREATE INDEX IF NOT EXISTS idx_announcements_status_lang
    ON public.announcements(status, language);
CREATE INDEX IF NOT EXISTS idx_announcements_published_at
    ON public.announcements(published_at DESC);

CREATE TRIGGER trg_announcements_updated_at
    BEFORE UPDATE ON public.announcements
    FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "announcements_select_published_or_admin" ON public.announcements;
CREATE POLICY "announcements_select_published_or_admin"
    ON public.announcements FOR SELECT
    USING (status = 'published' OR public.is_super_admin());

DROP POLICY IF EXISTS "announcements_super_admin_write" ON public.announcements;
CREATE POLICY "announcements_super_admin_write"
    ON public.announcements FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

GRANT SELECT ON TABLE public.announcements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE public.announcements TO authenticated;
