-- 0012_platform_settings.sql
-- Centralized platform settings and settings change audit history.
-- Super Admin only via RLS.

CREATE TABLE IF NOT EXISTS public.platform_settings (
    category TEXT NOT NULL,
    key TEXT NOT NULL,
    value JSONB NOT NULL,
    updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (category, key)
);

CREATE INDEX IF NOT EXISTS idx_platform_settings_category
    ON public.platform_settings (category);

CREATE TABLE IF NOT EXISTS public.platform_settings_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category TEXT NOT NULL,
    key TEXT NOT NULL,
    previous_value JSONB,
    new_value JSONB,
    admin_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    admin_email TEXT,
    action TEXT NOT NULL CHECK (action IN ('update', 'reset_category', 'reset_key')),
    result TEXT NOT NULL DEFAULT 'success' CHECK (result IN ('success', 'failed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_platform_settings_history_created_at
    ON public.platform_settings_history (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_platform_settings_history_category
    ON public.platform_settings_history (category);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super admins manage platform settings" ON public.platform_settings;
CREATE POLICY "Super admins manage platform settings"
    ON public.platform_settings
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'super_admin' AND p.is_active = true
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'super_admin' AND p.is_active = true
        )
    );

DROP POLICY IF EXISTS "Super admins read and append settings history" ON public.platform_settings_history;
CREATE POLICY "Super admins read and append settings history"
    ON public.platform_settings_history
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'super_admin' AND p.is_active = true
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'super_admin' AND p.is_active = true
        )
    );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.platform_settings TO authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.platform_settings_history TO authenticated, service_role;
