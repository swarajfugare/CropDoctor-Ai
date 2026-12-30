"""Farm expense CRUD endpoints."""

from __future__ import annotations

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, Response, status

from app.api.v1.deps import get_expense_repo, get_farm_repo
from app.core.errors import NotFoundError
from app.core.security import AuthenticatedUser, get_current_user
from app.repositories.farm_repo import FarmRepository
from app.repositories.phase5_repo import ExpenseRepository
from app.schemas.common import ErrorResponse
from app.schemas.phase5 import ExpenseCreate, ExpenseResponse, ExpenseUpdate

router = APIRouter(prefix="/expenses", tags=["Expenses"])


@router.get(
    "",
    response_model=list[ExpenseResponse],
    summary="List farmer's expenses",
    responses={401: {"model": ErrorResponse}},
)
def list_expenses(
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    repo: Annotated[ExpenseRepository, Depends(get_expense_repo)],
    farm_id: Annotated[UUID | None, Query()] = None,
    crop_id: Annotated[UUID | None, Query()] = None,
    category: Annotated[str | None, Query()] = None,
    date_from: Annotated[date | None, Query()] = None,
    date_to: Annotated[date | None, Query()] = None,
):
    return repo.list_by_owner(
        current_user.user_id,
        farm_id=farm_id,
        crop_id=crop_id,
        category=category,
        date_from=date_from,
        date_to=date_to,
    )


@router.post(
    "",
    response_model=ExpenseResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Record a farm expense",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
def create_expense(
    payload: ExpenseCreate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    repo: Annotated[ExpenseRepository, Depends(get_expense_repo)],
    farm_repo: Annotated[FarmRepository, Depends(get_farm_repo)],
):
    if farm_repo.get_by_id_and_owner(payload.farm_id, current_user.user_id) is None:
        raise NotFoundError("Farm")
    data = payload.model_dump()
    cid = data.pop("client_record_id", None)
    if cid is not None and hasattr(repo, "get_by_client_record_id"):
        existing = repo.get_by_client_record_id(current_user.user_id, cid)
        if existing is not None:
            return existing
    return repo.create(current_user.user_id, data)


@router.put(
    "/{expense_id}",
    response_model=ExpenseResponse,
    summary="Update an owned expense record",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
def update_expense(
    expense_id: UUID,
    payload: ExpenseUpdate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    repo: Annotated[ExpenseRepository, Depends(get_expense_repo)],
):
    item = repo.get_by_id_and_owner(expense_id, current_user.user_id)
    if item is None:
        raise NotFoundError("Expense")
    updates = payload.model_dump(exclude_unset=True)
    return item if not updates else repo.update(item, updates)


@router.delete(
    "/{expense_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an owned expense record",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
def delete_expense(
    expense_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    repo: Annotated[ExpenseRepository, Depends(get_expense_repo)],
) -> Response:
    item = repo.get_by_id_and_owner(expense_id, current_user.user_id)
    if item is None:
        raise NotFoundError("Expense")
    repo.delete(item)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
