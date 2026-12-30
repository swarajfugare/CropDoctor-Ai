-- =============================================================================
-- CropDoctor AI — Migration 0002: Row Level Security (RLS) Policies
-- =============================================================================
-- Security invariants:
--   1. Every table in `public` has RLS enabled (default deny).
--   2. Farmers can ONLY access their own rows.
--   3. Super Admin access is verified server-side via public.is_super_admin().
--   4. Farmers cannot escalate their own `role` or reactivate a suspended account.
--   5. Public/anonymous callers can read ONLY published knowledge, approved
--      advisory content, and published blog posts.
--   6. admin_audit_log is append-only (no UPDATE or DELETE policies).
-- =============================================================================

-- Helper: check if the current authenticated user is an active Super Admin.
-- SECURITY DEFINER avoids infinite recursion when evaluating policies on `profiles`.
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.profiles
        WHERE id = auth.uid()
          AND role = 'super_admin'
          AND is_active = TRUE
    );
$$;

-- Helper: prevent non-admin users from altering privileged profile columns
CREATE OR REPLACE FUNCTION public.prevent_role_escalation()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    IF NOT public.is_super_admin() THEN
        IF NEW.role IS DISTINCT FROM OLD.role THEN
            RAISE EXCEPTION 'Unauthorized: role cannot be changed by user';
        END IF;
        IF NEW.is_active IS DISTINCT FROM OLD.is_active THEN
            RAISE EXCEPTION 'Unauthorized: is_active cannot be changed by user';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_prevent_escalation ON public.profiles;
CREATE TRIGGER trg_profiles_prevent_escalation
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.prevent_role_escalation();

-- -----------------------------------------------------------------------------
-- Enable RLS on all 14 tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farms             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.plots             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.crops             ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_reports      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scan_feedback     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.follow_up_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.disease_knowledge ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.advisory_content  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.farm_diary        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expenses          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sync_queue        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.blog_posts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_audit_log   ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 1. profiles
-- -----------------------------------------------------------------------------
CREATE POLICY "profiles_select_own_or_admin"
    ON public.profiles FOR SELECT
    USING (id = auth.uid() OR public.is_super_admin());

CREATE POLICY "profiles_insert_self_as_farmer"
    ON public.profiles FOR INSERT
    WITH CHECK (id = auth.uid() AND role = 'farmer' AND is_active = TRUE);

CREATE POLICY "profiles_update_own_or_admin"
    ON public.profiles FOR UPDATE
    USING (id = auth.uid() OR public.is_super_admin())
    WITH CHECK (id = auth.uid() OR public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 2. farms
-- -----------------------------------------------------------------------------
CREATE POLICY "farms_select_own_or_admin"
    ON public.farms FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "farms_insert_own"
    ON public.farms FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "farms_update_own"
    ON public.farms FOR UPDATE
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "farms_delete_own"
    ON public.farms FOR DELETE
    USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 3. plots
-- -----------------------------------------------------------------------------
CREATE POLICY "plots_select_own_or_admin"
    ON public.plots FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "plots_insert_own"
    ON public.plots FOR INSERT
    WITH CHECK (
        owner_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.farms f
            WHERE f.id = farm_id AND f.owner_id = auth.uid()
        )
    );

CREATE POLICY "plots_update_own"
    ON public.plots FOR UPDATE
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "plots_delete_own"
    ON public.plots FOR DELETE
    USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 4. crops
-- -----------------------------------------------------------------------------
CREATE POLICY "crops_select_own_or_admin"
    ON public.crops FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "crops_insert_own"
    ON public.crops FOR INSERT
    WITH CHECK (
        owner_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.plots p
            WHERE p.id = plot_id AND p.owner_id = auth.uid()
        )
    );

CREATE POLICY "crops_update_own"
    ON public.crops FOR UPDATE
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "crops_delete_own"
    ON public.crops FOR DELETE
    USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 5. disease_knowledge (public read when published; admin writes)
-- -----------------------------------------------------------------------------
CREATE POLICY "disease_knowledge_select_published_or_admin"
    ON public.disease_knowledge FOR SELECT
    USING (is_published = TRUE OR public.is_super_admin());

CREATE POLICY "disease_knowledge_admin_write"
    ON public.disease_knowledge FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 6. advisory_content (public read when approved; admin writes)
-- -----------------------------------------------------------------------------
CREATE POLICY "advisory_content_select_approved_or_admin"
    ON public.advisory_content FOR SELECT
    USING (review_status = 'approved' OR public.is_super_admin());

CREATE POLICY "advisory_content_admin_write"
    ON public.advisory_content FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 7. scan_reports
-- -----------------------------------------------------------------------------
CREATE POLICY "scan_reports_select_own_or_admin"
    ON public.scan_reports FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "scan_reports_insert_own"
    ON public.scan_reports FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "scan_reports_update_own_or_admin"
    ON public.scan_reports FOR UPDATE
    USING (owner_id = auth.uid() OR public.is_super_admin())
    WITH CHECK (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "scan_reports_delete_own"
    ON public.scan_reports FOR DELETE
    USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 8. scan_feedback
-- -----------------------------------------------------------------------------
CREATE POLICY "scan_feedback_select_own_or_admin"
    ON public.scan_feedback FOR SELECT
    USING (user_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "scan_feedback_insert_own"
    ON public.scan_feedback FOR INSERT
    WITH CHECK (
        user_id = auth.uid()
        AND EXISTS (
            SELECT 1 FROM public.scan_reports s
            WHERE s.id = scan_id AND s.owner_id = auth.uid()
        )
    );

-- -----------------------------------------------------------------------------
-- 9. follow_up_records
-- -----------------------------------------------------------------------------
CREATE POLICY "follow_up_select_own_or_admin"
    ON public.follow_up_records FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "follow_up_insert_own"
    ON public.follow_up_records FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "follow_up_update_own"
    ON public.follow_up_records FOR UPDATE
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "follow_up_delete_own"
    ON public.follow_up_records FOR DELETE
    USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 10. farm_diary
-- -----------------------------------------------------------------------------
CREATE POLICY "farm_diary_select_own_or_admin"
    ON public.farm_diary FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "farm_diary_insert_own"
    ON public.farm_diary FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "farm_diary_update_own"
    ON public.farm_diary FOR UPDATE
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "farm_diary_delete_own"
    ON public.farm_diary FOR DELETE
    USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 11. expenses
-- -----------------------------------------------------------------------------
CREATE POLICY "expenses_select_own_or_admin"
    ON public.expenses FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "expenses_insert_own"
    ON public.expenses FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "expenses_update_own"
    ON public.expenses FOR UPDATE
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "expenses_delete_own"
    ON public.expenses FOR DELETE
    USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 12. sync_queue
-- -----------------------------------------------------------------------------
CREATE POLICY "sync_queue_select_own_or_admin"
    ON public.sync_queue FOR SELECT
    USING (owner_id = auth.uid() OR public.is_super_admin());

CREATE POLICY "sync_queue_insert_own"
    ON public.sync_queue FOR INSERT
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "sync_queue_update_own"
    ON public.sync_queue FOR UPDATE
    USING (owner_id = auth.uid())
    WITH CHECK (owner_id = auth.uid());

CREATE POLICY "sync_queue_delete_own"
    ON public.sync_queue FOR DELETE
    USING (owner_id = auth.uid());

-- -----------------------------------------------------------------------------
-- 13. blog_posts (public read when published; admin writes)
-- -----------------------------------------------------------------------------
CREATE POLICY "blog_posts_select_published_or_admin"
    ON public.blog_posts FOR SELECT
    USING (status = 'published' OR public.is_super_admin());

CREATE POLICY "blog_posts_admin_write"
    ON public.blog_posts FOR ALL
    USING (public.is_super_admin())
    WITH CHECK (public.is_super_admin());

-- -----------------------------------------------------------------------------
-- 14. admin_audit_log (append-only for Super Admin)
-- -----------------------------------------------------------------------------
CREATE POLICY "admin_audit_log_select_admin_only"
    ON public.admin_audit_log FOR SELECT
    USING (public.is_super_admin());

CREATE POLICY "admin_audit_log_insert_admin_only"
    ON public.admin_audit_log FOR INSERT
    WITH CHECK (public.is_super_admin());
