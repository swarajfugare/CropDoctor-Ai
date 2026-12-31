-- 0011_android_verification.sql
-- Adds server-authoritative Android OTP verification columns to public.profiles
-- so website-confirmed accounts cannot bypass Android's mandatory OTP flow.

ALTER TABLE public.profiles
    ADD COLUMN IF NOT EXISTS android_verified BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN IF NOT EXISTS android_verified_at TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS android_verification_method TEXT;

-- Backfill existing verified Android farmers (excluding web-channel signups).
UPDATE public.profiles p
SET
    android_verified = TRUE,
    android_verified_at = COALESCE(u.email_confirmed_at, p.created_at, timezone('utc', now())),
    android_verification_method = COALESCE(p.android_verification_method, 'legacy_backfill')
FROM auth.users u
WHERE p.id = u.id
  AND u.email_confirmed_at IS NOT NULL
  AND COALESCE(u.raw_user_meta_data ->> 'signup_channel', 'android') <> 'web'
  AND p.android_verified = FALSE;

-- Prevent authenticated clients from spoofing android_verified = TRUE directly via PostgREST.
CREATE OR REPLACE FUNCTION public.prevent_android_verification_spoofing()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    IF current_user = 'authenticated' THEN
        IF TG_OP = 'INSERT' THEN
            NEW.android_verified := FALSE;
            NEW.android_verified_at := NULL;
            NEW.android_verification_method := NULL;
        ELSIF TG_OP = 'UPDATE' THEN
            NEW.android_verified := OLD.android_verified;
            NEW.android_verified_at := OLD.android_verified_at;
            NEW.android_verification_method := OLD.android_verification_method;
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_android_verification_spoofing ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_android_verification_spoofing
    BEFORE INSERT OR UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.prevent_android_verification_spoofing();
