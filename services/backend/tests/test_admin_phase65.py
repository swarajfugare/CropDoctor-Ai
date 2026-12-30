"""Phase 6.5 tests for Blog & Educational Content Management."""

from __future__ import annotations

from uuid import uuid4

from fastapi.testclient import TestClient

from app.core.config import Settings
from app.db.models import AdminAuditLog, BlogPost, Profile
from app.db.session import get_db
from app.main import create_app


class _Query:
    def __init__(self, rows: list):
        self._rows = list(rows)

    def _matches(self, row, expr) -> bool:
        if hasattr(expr, "clauses"):
            return any(self._matches(row, c) for c in expr.clauses)
        clause = getattr(expr, "left", None)
        right = getattr(expr, "right", None)
        op_name = getattr(getattr(expr, "operator", None), "__name__", "")
        col_name = getattr(clause, "name", None)
        if col_name is None:
            return True
        val = getattr(row, col_name, None)
        target = getattr(right, "value", None)
        if op_name == "eq":
            return val == target
        if op_name == "ilike_op":
            if val is None or target is None:
                return False
            return str(target).strip("%").lower() in str(val).lower()
        return True

    def filter(self, *exprs):
        rows = self._rows
        for e in exprs:
            rows = [r for r in rows if self._matches(r, e)]
        return _Query(rows)

    def order_by(self, *_args):
        return self

    def offset(self, n: int):
        return _Query(self._rows[n:])

    def limit(self, n: int):
        return _Query(self._rows[:n])

    def count(self) -> int:
        return len(self._rows)

    def all(self) -> list:
        return list(self._rows)

    def first(self):
        return self._rows[0] if self._rows else None


class _FakeDb:
    def __init__(self, datasets: dict):
        self.datasets = datasets

    def query(self, model):
        return _Query(self.datasets.get(model, []))

    def add(self, obj):
        self.datasets.setdefault(obj.__class__, []).append(obj)

    def commit(self):
        pass

    def rollback(self):
        pass


def _seed(test_env):
    admin_uid = test_env["farmer_a"].user_id
    admin_profile = test_env["profile_repo"].items[admin_uid]
    admin_profile.role = "super_admin"
    admin_profile.is_active = True

    db = _FakeDb(
        {
            Profile: list(test_env["profile_repo"].items.values()),
            BlogPost: [],
            AdminAuditLog: [],
        }
    )
    test_env["app"].dependency_overrides[get_db] = lambda: db
    return db


def test_blogs_require_auth():
    client = TestClient(create_app(Settings(app_env="test", supabase_jwt_secret="s" * 32)))
    bid = uuid4()
    assert client.get("/api/v1/admin/blogs").status_code == 401
    assert client.get(f"/api/v1/admin/blogs/{bid}").status_code == 401
    assert client.post("/api/v1/admin/blogs", json={}).status_code == 401
    assert client.put(f"/api/v1/admin/blogs/{bid}", json={}).status_code == 401


def test_blogs_forbid_farmer(test_env):
    client = test_env["client"]
    assert client.get("/api/v1/admin/blogs").status_code == 403
    assert client.get(f"/api/v1/admin/blogs/{uuid4()}").status_code == 403


def test_blog_crud_slug_validation_and_publish_timestamp(test_env):
    db = _seed(test_env)
    client = test_env["client"]

    # Invalid slug -> 422
    bad_slug = client.post(
        "/api/v1/admin/blogs",
        json={"slug": "Bad Slug!", "language": "en", "title": "Test", "body": "Body"},
    )
    assert bad_slug.status_code == 422

    # Valid draft in Hindi
    created = client.post(
        "/api/v1/admin/blogs",
        json={
            "slug": "healthy-tomato-nursery",
            "language": "hi",
            "title": "स्वस्थ टमाटर नर्सरी कैसे तैयार करें",
            "summary": "नर्सरी में जल निकासी और साफ मिट्टी का महत्व।",
            "body": "टमाटर के स्वस्थ पौधों के लिए हवादार और स्वच्छ नर्सरी आवश्यक है।",
            "seo_title": "स्वस्थ टमाटर नर्सरी",
        },
    )
    assert created.status_code == 201
    bid = created.json()["id"]
    assert created.json()["status"] == "draft"
    assert created.json()["published_at"] is None

    # Publish stamps published_at
    pub = client.put(f"/api/v1/admin/blogs/{bid}", json={"status": "published"})
    assert pub.status_code == 200
    assert pub.json()["status"] == "published"
    assert pub.json()["published_at"] is not None

    # Filter by language & status
    lst = client.get("/api/v1/admin/blogs?language=hi&status=published")
    assert lst.status_code == 200
    assert lst.json()["total"] == 1

    # Detail includes audit history
    det = client.get(f"/api/v1/admin/blogs/{bid}")
    assert det.status_code == 200
    assert len(det.json()["audit_history"]) == 2
    assert len(db.datasets[AdminAuditLog]) == 2
    assert client.get(f"/api/v1/admin/blogs/{uuid4()}").status_code == 404
