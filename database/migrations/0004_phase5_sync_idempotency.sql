-- =============================================================================
-- CropDoctor AI — Migration 0004: Idempotent Offline Sync Keys (Additive)
-- =============================================================================
-- Non-destructive migration adding client_record_id + owner-scoped unique
-- constraints for safe offline retries on farm_diary, expenses, and
-- follow_up_records.
--
-- NOT executed remotely until explicitly approved by the project owner.
-- =============================================================================

ALTER TABLE public.farm_diary
    ADD COLUMN IF NOT EXISTS client_record_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS uq_farm_diary_owner_client_record
    ON public.farm_diary (owner_id, client_record_id)
    WHERE client_record_id IS NOT NULL;

ALTER TABLE public.expenses
    ADD COLUMN IF NOT EXISTS client_record_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS uq_expenses_owner_client_record
    ON public.expenses (owner_id, client_record_id)
    WHERE client_record_id IS NOT NULL;

ALTER TABLE public.follow_up_records
    ADD COLUMN IF NOT EXISTS client_record_id UUID;

CREATE UNIQUE INDEX IF NOT EXISTS uq_follow_up_owner_client_record
    ON public.follow_up_records (owner_id, client_record_id)
    WHERE client_record_id IS NOT NULL;
