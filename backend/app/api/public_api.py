"""Public API (/api/public): referentials marked "anonymous access" are read without any account.

Off unless an administrator enables it (Settings > Public API): while it is off, every route here answers 404, like
the MCP server does. A referential is only served when it is marked anonymous, enabled, and not confidential.
The routes are read-only and reuse the handlers of the authenticated API, run as an anonymous account that can
read that one referential and nothing else. Personal data columns stay masked (`reveal` is never allowed) and
the lookups never call an online enrichment service.
Requests are limited per IP address (Settings > Rate limits).
"""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from .. import appsettings
from ..auth import CurrentUser, limit_requests
from ..config import ReferentialConfig
from ..db import get_db
from ..models import LEVELS
from ..service import Service
from .deps import get_service
from .referentials import export as export_referential, get_rows, lookup as lookup_value

PUBLIC = {"security": []}  # no Bearer scheme for these operations in the OpenAPI document


def _gate(request: Request, db: Session = Depends(get_db)) -> None:
    if not appsettings.load(db, "public_api").enabled:
        raise HTTPException(404, "the public API is disabled (Settings > Public API)")
    limit_requests(db, f"ip:{visitor_ip(request)}", "public_per_minute")


router = APIRouter(tags=["public"], dependencies=[Depends(_gate)])


def visitor_ip(request: Request) -> str:
    """Address of the visitor for the rate limit: the last address of X-Forwarded-For, the one the reverse proxy
    appended. The first one is written by the client itself and would let anyone change address at will."""
    fwd = request.headers.get("x-forwarded-for")
    if fwd:
        return fwd.split(",")[-1].strip()[:64]
    return request.client.host if request.client else "unknown"


def anonymous(ref_id: str) -> CurrentUser:
    """The account of a visitor without credentials: it reads one referential, and no other."""
    return CurrentUser(
        id=0, username="anonymous", display_name=None, email=None, role="anonymous", must_change_password=False,
        grants={ref_id: LEVELS["read"]}, allowed=frozenset({ref_id}), auth_source="public",
    )


def public_ref(service: Service, ref_id: str) -> ReferentialConfig:
    """The referential if it may be read anonymously. Anything else is reported as unknown (404)."""
    ref = service.get(ref_id)
    if not ref or not ref.anonymous_access or not ref.enabled or ref.confidential:
        raise HTTPException(404, f"unknown referential: '{ref_id}'")
    return ref


def _public_quality(quality: dict[str, Any] | None) -> dict[str, Any] | None:
    """Quality of the published version: score and each check's outcome. Examples of failing values and error
    messages are left out: they can quote the data itself."""
    if not quality:
        return None
    checks = [
        {
            "name": c.get("name"), "column": c.get("column"), "check": c.get("check"), "severity": c.get("severity"),
            "ok": c.get("ok"), "pass_pct": c.get("pass_pct"), "checked": c.get("checked"), "failing": c.get("failing"),
        }
        for c in quality.get("checks") or []
    ]
    return {
        "score": quality.get("score"), "status": quality.get("status"), "rows": quality.get("rows"),
        "checked_at": quality.get("checked_at"), "sampled": bool(quality.get("sampled")), "checks": checks,
    }


def _summary(service: Service, ref: ReferentialConfig) -> dict[str, Any]:
    """What a visitor may know: no source address, no file path, no owner contact, no configuration."""
    meta = service.metas.get(ref.id, {})
    return {
        "quality": _public_quality(meta.get("quality")),
        "id": ref.id,
        "name": ref.name,
        "description": ref.description,
        "category": ref.category,
        "tags": ref.tags,
        "homepage": ref.homepage,
        "license": ref.license,
        "visibility": ref.visibility,
        "key": ref.key,
        "has_data": service.has_data(ref.id),
        "version": meta.get("version"),
        "row_count": meta.get("row_count"),
        "data_updated_at": meta.get("data_updated_at"),
        "columns": [{"name": c["name"], "type": c.get("type", "")} for c in meta.get("columns") or []],
    }


@router.get("/public/referentials", summary="Referentials readable without an account", openapi_extra=PUBLIC)
def list_public(service: Service = Depends(get_service)) -> list[dict[str, Any]]:
    out = []
    for ref in service.refs.values():
        if ref.anonymous_access and ref.enabled and not ref.confidential:
            out.append(_summary(service, ref))
    return out


@router.get("/public/referentials/{ref_id}", summary="Referential readable without an account", openapi_extra=PUBLIC)
def get_public(ref_id: str, service: Service = Depends(get_service)) -> dict[str, Any]:
    return _summary(service, public_ref(service, ref_id))


@router.get("/public/referentials/{ref_id}/rows", summary="Query the data (no account)", openapi_extra=PUBLIC,
            description="Same filters as the authenticated /referentials/{id}/rows: `column=value`, `column__operator=value`, "
                        "`q` for a full-text search, `sort`, `columns`.")
def rows_public(
    ref_id: str,
    request: Request,
    q: str | None = None,
    sort: str | None = None,
    columns: str | None = None,
    limit: int = Query(50, ge=0),
    offset: int = Query(0, ge=0),
    count: bool = True,
    service: Service = Depends(get_service),
    db: Session = Depends(get_db),
):
    public_ref(service, ref_id)
    return get_rows(ref_id, request, q=q, sort=sort, columns=columns, limit=limit, offset=offset, count=count,
                    reveal=False, service=service, user=anonymous(ref_id), db=db)


@router.get("/public/referentials/{ref_id}/lookup/{value:path}", summary="Exact lookup by key (no account)",
            openapi_extra=PUBLIC)
def lookup_public(ref_id: str, request: Request, value: str, all: bool = False,
                  flat: bool = Query(False, description="MaxMind DB: dotted keys, English names only"),
                  service: Service = Depends(get_service), db: Session = Depends(get_db)):
    public_ref(service, ref_id)
    return lookup_value(ref_id, request, value, all=all, enrich=False, flat=flat, reveal=False,
                        service=service, user=anonymous(ref_id), db=db)


@router.get("/public/referentials/{ref_id}/export", summary="Export the data (no account)", openapi_extra=PUBLIC)
def export_public(
    ref_id: str,
    request: Request,
    format: Literal["csv", "json", "jsonl", "parquet", "xlsx"] = "csv",
    q: str | None = None,
    sort: str | None = None,
    columns: str | None = None,
    limit: int | None = Query(None, ge=1),
    service: Service = Depends(get_service),
    db: Session = Depends(get_db),
) -> FileResponse:
    public_ref(service, ref_id)
    return export_referential(ref_id, request, format=format, q=q, sort=sort, columns=columns, limit=limit,
                              reveal=False, service=service, user=anonymous(ref_id), db=db)
