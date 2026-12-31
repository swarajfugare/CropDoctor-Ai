-- Migration 0006: Grant SELECT on public content tables to anon role
-- Purpose: Allow unauthenticated public website and public API endpoints
--          (/api/v1/public/diseases, /api/v1/public/blogs, /api/v1/advisories)
--          to query published/approved content via SUPABASE_ANON_KEY.
-- Impact:  Non-destructive privilege grant only. Row-Level Security (RLS)
--          policies in 0002_rls_policies.sql remain active and restrict anon
--          visibility strictly to:
--            - disease_knowledge: is_published = true
--            - advisory_content:  review_status = 'approved'
--            - blog_posts:        status = 'published'

GRANT SELECT ON TABLE public.disease_knowledge TO anon;
GRANT SELECT ON TABLE public.advisory_content TO anon;
GRANT SELECT ON TABLE public.blog_posts TO anon;
