"""Plot endpoints with strict parent farm and plot ownership checks."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Response, status

from app.api.v1.deps import get_plot_service
from app.core.security import AuthenticatedUser, get_current_user
from app.schemas.common import ErrorResponse
from app.schemas.plot import PlotCreate, PlotResponse, PlotUpdate
from app.services.plot_service import PlotService

router = APIRouter(tags=["Plots"])


@router.get(
    "/farms/{farm_id}/plots",
    response_model=list[PlotResponse],
    summary="List plots belonging to an owned farm",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def list_plots(
    farm_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    plot_service: Annotated[PlotService, Depends(get_plot_service)],
):
    return plot_service.list_plots_for_farm(farm_id, current_user.user_id)


@router.post(
    "/farms/{farm_id}/plots",
    response_model=PlotResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a plot under an owned farm",
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def create_plot(
    farm_id: UUID,
    payload: PlotCreate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    plot_service: Annotated[PlotService, Depends(get_plot_service)],
):
    return plot_service.create_plot(farm_id, current_user.user_id, payload)


@router.put(
    "/plots/{plot_id}",
    response_model=PlotResponse,
    summary="Update an owned plot",
    responses={
        401: {"model": ErrorResponse},
        404: {"model": ErrorResponse},
        422: {"model": ErrorResponse},
    },
)
async def update_plot(
    plot_id: UUID,
    payload: PlotUpdate,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    plot_service: Annotated[PlotService, Depends(get_plot_service)],
):
    return plot_service.update_plot(plot_id, current_user.user_id, payload)


@router.delete(
    "/plots/{plot_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete an owned plot",
    responses={401: {"model": ErrorResponse}, 404: {"model": ErrorResponse}},
)
async def delete_plot(
    plot_id: UUID,
    current_user: Annotated[AuthenticatedUser, Depends(get_current_user)],
    plot_service: Annotated[PlotService, Depends(get_plot_service)],
) -> Response:
    plot_service.delete_plot(plot_id, current_user.user_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
