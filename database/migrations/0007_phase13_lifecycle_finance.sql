-- Migration 0007 (PROPOSED / NOT YET APPLIED TO PRODUCTION):
-- Phase 13: Crop Lifecycle Dates & Dedicated Harvest Records
--
-- Purpose:
--   1. Add expected_harvest_date, actual_harvest_date, and notes to public.crops.
--   2. Add public.harvest_records table with owner/admin RLS policies.
-- Impact:
--   Additive only; safe for existing rows. Do NOT apply to production without explicit approval.
-- Rollback:
--   DROP TABLE IF EXISTS public.harvest_records;
--   ALTER TABLE public.crops DROP COLUMN IF EXISTS notes, DROP COLUMN IF EXISTS actual_harvest_date, DROP COLUMN IF EXISTS expected_harvest_date;

ALTER TABLE public.crops
    ADD COLUMN IF NOT EXISTS expected_harvest_date DATE,
    ADD COLUMN IF NOT EXISTS actual_harvest_date DATE,
    ADD COLUMN IF NOT EXISTS notes TEXT;

CREATE TABLE IF NOT EXISTS public.harvest_records (
    id                     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    owner_id               UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    crop_id                UUID NOT NULL REFERENCES public.crops(id) ON DELETE CASCADE,
    harvest_date           DATE NOT NULL DEFAULT CURRENT_DATE,
    quantity               NUMERIC(12, 2) NOT NULL CHECK (quantity >= 0),
    unit                   TEXT NOT NULL DEFAULT 'kg',
    quality_grade          TEXT,
    selling_price          NUMERIC(12, 2) CHECK (selling_price IS NULL OR selling_price >= 0),
    transportation_expense NUMERIC(12, 2) DEFAULT 0 CHECK (transportation_expense >= 0),
    total_sale_value       NUMERIC(12, 2) DEFAULT 0 CHECK (total_sale_value >= 0),
    buyer_name             TEXT,
    notes                  TEXT,
    created_at             TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.harvest_records ENABLE ROW LEVEL SECURITY;

CREATE POLICY "harvest_records_select_own_or_admin"
    ON public.harvest_records FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "harvest_records_insert_own"
    ON public.harvest_records FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "harvest_records_update_own"
    ON public.harvest_records FOR UPDATE
    USING (owner_id = auth.uid()) WITH CHECK (owner_id = auth.uid());

CREATE POLICY "harvest_records_delete_own"
    ON public.harvest_records FOR DELETE
    USING (owner_id = auth.uid());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.harvest_records TO authenticated;
