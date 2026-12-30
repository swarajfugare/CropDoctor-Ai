"""Tests ensuring public website APIs expose ONLY published content."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import uuid4

from app.db.models import BlogPost, DiseaseKnowledge
from app.db.session import get_db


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
        rcls = right.__class__.__name__
        if rcls == "True_":
            target = True
        elif rcls == "False_":
            target = False
        else:
            target = getattr(right, "value", None)
        if op_name == "is_":
            return val is target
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


def test_public_endpoints_hide_drafts_and_filter_language(test_env):
    now = datetime.now(UTC)
    pub_mr = DiseaseKnowledge(
        id=uuid4(),
        crop_name="Tomato",
        disease_name="लवकर येणारा करपा",
        symptoms="पानांवर तपकिरी डाग.",
        language="mr",
        is_published=True,
        created_at=now,
        updated_at=now,
    )
    draft_mr = DiseaseKnowledge(
        id=uuid4(),
        crop_name="Potato",
        disease_name="ड्राफ्ट रोग",
        symptoms="लक्षणे.",
        language="mr",
        is_published=False,
        created_at=now,
        updated_at=now,
    )
    pub_blog = BlogPost(
        id=uuid4(),
        slug="kharif-tips",
        language="mr",
        title="खरीप हंगामातील काळजी",
        body="माती आणि पाण्याचा योग्य निचरा.",
        status="published",
        published_at=now,
        created_at=now,
        updated_at=now,
    )
    draft_blog = BlogPost(
        id=uuid4(),
        slug="secret-draft",
        language="mr",
        title="ड्राफ्ट लेख",
        body="अप्रसिद्ध.",
        status="draft",
        created_at=now,
        updated_at=now,
    )
    db = _FakeDb({DiseaseKnowledge: [pub_mr, draft_mr], BlogPost: [pub_blog, draft_blog]})
    test_env["app"].dependency_overrides[get_db] = lambda: db
    client = test_env["client"]

    # Published only for diseases
    dis = client.get("/api/v1/public/diseases?language=mr")
    assert dis.status_code == 200
    assert dis.json()["total"] == 1
    assert dis.json()["items"][0]["id"] == str(pub_mr.id)
    assert client.get(f"/api/v1/public/diseases/{draft_mr.id}").status_code == 404
    assert client.get("/api/v1/public/diseases?language=en").json()["total"] == 0

    # Published only for blogs
    blogs = client.get("/api/v1/public/blogs?language=mr")
    assert blogs.status_code == 200
    assert blogs.json()["total"] == 1
    assert blogs.json()["items"][0]["slug"] == "kharif-tips"
    assert client.get("/api/v1/public/blogs/secret-draft?language=mr").status_code == 404
    assert client.get("/api/v1/public/blogs/kharif-tips?language=mr").status_code == 200
