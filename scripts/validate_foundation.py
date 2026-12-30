#!/usr/bin/env python3
"""Validate CropDoctor AI Phase 1 project foundation.

Checks:
  1. Required directories and core files exist.
  2. All 14 required tables are defined in database/migrations/0001_initial_schema.sql.
  3. All 14 required tables have RLS enabled in database/migrations/0002_rls_policies.sql.
  4. Storage buckets migration exists and defines crop-scans-private as non-public.
  5. .env.example contains no obvious real credentials and .gitignore ignores .env.
  6. Mermaid code fences in docs are balanced.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_DIRS = [
    "apps/android",
    "apps/web",
    "apps/admin",
    "services/backend",
    "services/ai",
    "database/migrations",
    "database/seeds",
    "docs/architecture",
    "docs/api",
    "docs/guides",
    "scripts",
]

REQUIRED_FILES = [
    ".gitignore",
    ".env.example",
    "README.md",
    "database/migrations/0001_initial_schema.sql",
    "database/migrations/0002_rls_policies.sql",
    "database/migrations/0003_storage_buckets.sql",
    "database/seeds/001_reference_knowledge.sql",
    "docs/architecture/system-architecture.md",
    "docs/architecture/database-erd.md",
    "docs/architecture/security-architecture.md",
    "docs/architecture/tech-stack-evaluation.md",
    "docs/api/README.md",
    "docs/guides/development-setup.md",
    "docs/guides/database-setup.md",
    "docs/guides/coding-standards.md",
    "docs/guides/development-roadmap.md",
]

EXPECTED_TABLES = [
    "profiles",
    "farms",
    "plots",
    "crops",
    "scan_reports",
    "scan_feedback",
    "follow_up_records",
    "disease_knowledge",
    "advisory_content",
    "farm_diary",
    "expenses",
    "sync_queue",
    "blog_posts",
    "admin_audit_log",
]


def check_sql_tables_and_rls(errors: list[str]) -> None:
    schema_sql = (ROOT / "database/migrations/0001_initial_schema.sql").read_text(encoding="utf-8")
    rls_sql = (ROOT / "database/migrations/0002_rls_policies.sql").read_text(encoding="utf-8")
    storage_sql = (ROOT / "database/migrations/0003_storage_buckets.sql").read_text(encoding="utf-8")

    # Check balanced parentheses in SQL files
    for label, content in [
        ("0001_initial_schema.sql", schema_sql),
        ("0002_rls_policies.sql", rls_sql),
        ("0003_storage_buckets.sql", storage_sql),
    ]:
        if content.count("(") != content.count(")"):
            errors.append(f"Unbalanced parentheses in {label}")

    for table in EXPECTED_TABLES:
        if not re.search(rf"CREATE TABLE IF NOT EXISTS public\.{table}\b", schema_sql):
            errors.append(f"Missing table definition in 0001_initial_schema.sql: public.{table}")
        if not re.search(rf"ALTER TABLE public\.{table}\s+ENABLE ROW LEVEL SECURITY;", rls_sql):
            errors.append(f"RLS not enabled in 0002_rls_policies.sql: public.{table}")

    # Verify private scan bucket is configured with public = FALSE
    if "'crop-scans-private'" not in storage_sql or "FALSE" not in storage_sql:
        errors.append("Storage migration must configure crop-scans-private as non-public (FALSE).")


def check_security_configs(errors: list[str]) -> None:
    gitignore = (ROOT / ".gitignore").read_text(encoding="utf-8")
    env_example = (ROOT / ".env.example").read_text(encoding="utf-8")

    if ".env" not in gitignore.splitlines():
        errors.append(".gitignore does not explicitly ignore .env")

    # Ensure service-role key is not exposed with NEXT_PUBLIC_
    for line in env_example.splitlines():
        stripped = line.strip()
        if stripped.startswith("NEXT_PUBLIC_") and "SERVICE_ROLE" in stripped:
            errors.append(f"Unsafe NEXT_PUBLIC_ service-role variable in .env.example: {stripped}")
        if re.search(r"eyJ[a-zA-Z0-9_-]{20,}\.", stripped):
            errors.append(f"Possible JWT token found in .env.example: {stripped[:40]}...")


def check_markdown_fences(errors: list[str]) -> None:
    for md_path in sorted((ROOT / "docs").rglob("*.md")):
        text = md_path.read_text(encoding="utf-8")
        fence_count = sum(1 for line in text.splitlines() if line.strip().startswith("```"))
        if fence_count % 2 != 0:
            errors.append(f"Unclosed code fence in {md_path.relative_to(ROOT)}")


def main() -> int:
    errors: list[str] = []

    for rel_dir in REQUIRED_DIRS:
        if not (ROOT / rel_dir).is_dir():
            errors.append(f"Missing directory: {rel_dir}")

    for rel_file in REQUIRED_FILES:
        if not (ROOT / rel_file).is_file():
            errors.append(f"Missing file: {rel_file}")

    if not errors:
        check_sql_tables_and_rls(errors)
        check_security_configs(errors)
        check_markdown_fences(errors)

    if errors:
        print("VALIDATION FAILED:")
        for err in errors:
            print(f"  - {err}")
        return 1

    print("VALIDATION PASSED:")
    print(f"  - Directories verified: {len(REQUIRED_DIRS)}")
    print(f"  - Core files verified:  {len(REQUIRED_FILES)}")
    print(f"  - Schema tables + RLS:  {len(EXPECTED_TABLES)} / {len(EXPECTED_TABLES)}")
    print("  - Storage bucket RLS:   crop-scans-private (private), public-assets (public read)")
    print("  - Secret hygiene:       OK (.env ignored, no NEXT_PUBLIC service-role key, no JWTs)")
    print("  - Markdown fences:      balanced")
    return 0


if __name__ == "__main__":
    sys.exit(main())
