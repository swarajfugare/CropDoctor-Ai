-- =============================================================================
-- CropDoctor AI — Migration 0003: Supabase Storage Buckets & Policies
-- =============================================================================
-- Path convention for private scans:
--   crop-scans-private/<owner_id>/<scan_or_followup_uuid>.<ext>
-- Access to private scans is granted via short-lived signed URLs issued by the
-- backend API after checking ownership or Super Admin role.
-- =============================================================================

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    (
        'crop-scans-private',
        'crop-scans-private',
        FALSE,
        5242880, -- 5 MB
        ARRAY['image/jpeg', 'image/png', 'image/webp']
    ),
    (
        'public-assets',
        'public-assets',
        TRUE,
        5242880, -- 5 MB
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']
    )
ON CONFLICT (id) DO NOTHING;

-- Private bucket: farmers can read/upload/delete ONLY inside their own user folder
CREATE POLICY "scans_private_select_own_or_admin"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'crop-scans-private'
        AND (
            (storage.foldername(name))[1] = auth.uid()::text
            OR public.is_super_admin()
        )
    );

CREATE POLICY "scans_private_insert_own"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'crop-scans-private'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

CREATE POLICY "scans_private_delete_own"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'crop-scans-private'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- Public assets bucket: anyone can read; only Super Admin can upload/modify/delete
CREATE POLICY "public_assets_select_all"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'public-assets');

CREATE POLICY "public_assets_admin_write"
    ON storage.objects FOR ALL
    USING (bucket_id = 'public-assets' AND public.is_super_admin())
    WITH CHECK (bucket_id = 'public-assets' AND public.is_super_admin());
