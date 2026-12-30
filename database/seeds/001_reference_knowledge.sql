-- =============================================================================
-- CropDoctor AI — Seed 001: Reference Structure (DRAFT / NON-PRESCRIPTIVE)
-- =============================================================================
-- IMPORTANT:
--   Per CropDoctor_AI_Complete_Project_Plan.pdf (Section 08 & 12):
--   - Do NOT seed unverified pesticide dosages or chemical prescriptions.
--   - All entries below are marked is_published = FALSE / review_status = 'draft'
--     until reviewed by a qualified agricultural source or Super Admin.
--   - Contains ZERO credentials, passwords, or fake farmer scan records.
-- =============================================================================

INSERT INTO public.disease_knowledge (
    crop_name,
    disease_name,
    symptoms,
    prevention,
    advisory,
    source_url,
    reviewed_by,
    reviewed_at,
    language,
    is_published
)
VALUES
    (
        'Tomato',
        'Healthy',
        'Leaves show uniform green color with no visible spots, curling, lesions, or wilting.',
        'Maintain proper spacing, balanced irrigation, and regular field scouting.',
        'Continue routine monitoring and log periodic crop-health observations.',
        NULL,
        'pending_agronomist_review',
        NULL,
        'en',
        FALSE
    ),
    (
        'Tomato',
        'Early Blight',
        'Placeholder draft entry: concentric dark rings on older lower leaves with surrounding yellowing.',
        'Practice crop rotation, avoid overhead leaf wetness, and remove heavily affected plant debris.',
        'Draft only: verify symptoms with a local agricultural extension officer before taking treatment action.',
        NULL,
        'pending_agronomist_review',
        NULL,
        'en',
        FALSE
    )
ON CONFLICT (crop_name, disease_name, language) DO NOTHING;
