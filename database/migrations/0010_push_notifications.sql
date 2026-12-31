-- 0010_push_notifications.sql
-- Additive schema for real FCM push notifications, device token registration,
-- delivery logs, and per-user notification preferences.

CREATE TABLE IF NOT EXISTS public.device_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    device_token TEXT NOT NULL,
    platform TEXT NOT NULL DEFAULT 'android' CHECK (platform IN ('android', 'ios', 'web')),
    app_version TEXT,
    language TEXT NOT NULL DEFAULT 'mr' CHECK (language IN ('mr', 'hi', 'en')),
    is_active BOOLEAN NOT NULL DEFAULT true,
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (user_id, device_token)
);

CREATE INDEX IF NOT EXISTS idx_device_registrations_user_active
    ON public.device_registrations (user_id, is_active);

CREATE INDEX IF NOT EXISTS idx_device_registrations_token
    ON public.device_registrations (device_token);

CREATE TABLE IF NOT EXISTS public.notification_preferences (
    user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    advisories_enabled BOOLEAN NOT NULL DEFAULT true,
    scan_updates_enabled BOOLEAN NOT NULL DEFAULT true,
    weather_alerts_enabled BOOLEAN NOT NULL DEFAULT true,
    announcements_enabled BOOLEAN NOT NULL DEFAULT true,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'advisories'
        CHECK (category IN ('advisories', 'scan_updates', 'weather_alerts', 'announcements')),
    language TEXT NOT NULL DEFAULT 'mr' CHECK (language IN ('mr', 'hi', 'en', 'all')),
    target_type TEXT NOT NULL DEFAULT 'all'
        CHECK (target_type IN ('all', 'language', 'district', 'crop', 'user_ids')),
    target_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    deep_link TEXT NOT NULL DEFAULT '/dashboard',
    sent_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'sent', 'partial', 'failed')),
    recipient_count INTEGER NOT NULL DEFAULT 0,
    delivered_count INTEGER NOT NULL DEFAULT 0,
    failed_count INTEGER NOT NULL DEFAULT 0,
    error_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_notifications_created_at
    ON public.notifications (created_at DESC);

CREATE TABLE IF NOT EXISTS public.notification_deliveries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    notification_id UUID NOT NULL REFERENCES public.notifications(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    device_registration_id UUID REFERENCES public.device_registrations(id) ON DELETE SET NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'delivered', 'failed', 'skipped')),
    provider_message_id TEXT,
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    sent_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_notification_deliveries_notification_id
    ON public.notification_deliveries (notification_id);

-- Enable RLS
ALTER TABLE public.device_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_deliveries ENABLE ROW LEVEL SECURITY;

-- Policies for device_registrations
DROP POLICY IF EXISTS "Users manage own device registrations" ON public.device_registrations;
CREATE POLICY "Users manage own device registrations"
    ON public.device_registrations
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Policies for notification_preferences
DROP POLICY IF EXISTS "Users manage own notification preferences" ON public.notification_preferences;
CREATE POLICY "Users manage own notification preferences"
    ON public.notification_preferences
    FOR ALL
    TO authenticated
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

-- Policies for notifications & notification_deliveries (super admins)
DROP POLICY IF EXISTS "Super admins manage notifications" ON public.notifications;
CREATE POLICY "Super admins manage notifications"
    ON public.notifications
    FOR ALL
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'super_admin'
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'super_admin'
        )
    );

DROP POLICY IF EXISTS "Super admins read notification deliveries" ON public.notification_deliveries;
CREATE POLICY "Super admins read notification deliveries"
    ON public.notification_deliveries
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid() AND p.role = 'super_admin'
        )
    );

-- Grants for authenticated and service_role
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.device_registrations TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_preferences TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notifications TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.notification_deliveries TO authenticated, service_role;
