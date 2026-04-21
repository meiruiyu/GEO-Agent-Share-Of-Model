from pathlib import Path

from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.config import get_settings
from app.schemas import (
    AuditSomResponse,
    BrandAuditRequest,
    CompetitorAnalysisResponse,
    FullReportResponse,
    GeneratedContentResponse,
    QueryListResponse,
)
from app.services.geo_agent import GeoAgentService
from app.services.mock_full_report import build_mock_full_report

settings = get_settings()
service = GeoAgentService(settings)
workspace_root = Path(__file__).resolve().parents[2]
frontend_dist = workspace_root / "frontend" / "dist"

app = FastAPI(title=settings.app_name)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Mock-Data"],
)


@app.get("/health")
async def healthcheck() -> dict[str, str]:
    return {
        "status": "ok",
        "environment": settings.app_env,
        "mock_openai": str(settings.mock_openai).lower(),
    }


@app.post(f"{settings.api_prefix}/generate-queries", response_model=QueryListResponse)
async def generate_queries(payload: BrandAuditRequest, response: Response) -> QueryListResponse:
    if settings.mock_openai:
        response.headers["X-Mock-Data"] = "1"
        return QueryListResponse(queries=build_mock_full_report(payload).queries)
    resolved_payload = await service.resolve_brand_context(payload)
    return QueryListResponse(queries=await service._generate_queries(resolved_payload))


@app.post(f"{settings.api_prefix}/audit-som", response_model=AuditSomResponse)
async def audit_som(payload: BrandAuditRequest, response: Response) -> AuditSomResponse:
    if settings.mock_openai:
        response.headers["X-Mock-Data"] = "1"
        mock = build_mock_full_report(payload)
        return AuditSomResponse(
            queries=mock.queries,
            evidence=mock.evidence,
            extractions=mock.extractions,
            metrics=mock.metrics,
        )
    resolved_payload = await service.resolve_brand_context(payload)
    queries = await service._generate_queries(resolved_payload)
    evidence, extractions, metrics = await service._audit_som(resolved_payload, queries)
    return AuditSomResponse(
        queries=queries,
        evidence=evidence,
        extractions=extractions,
        metrics=metrics,
    )


@app.post(f"{settings.api_prefix}/analyze-competitors", response_model=CompetitorAnalysisResponse)
async def analyze_competitors(payload: BrandAuditRequest, response: Response) -> CompetitorAnalysisResponse:
    if settings.mock_openai:
        response.headers["X-Mock-Data"] = "1"
        mock = build_mock_full_report(payload)
        return CompetitorAnalysisResponse(
            queries=mock.queries,
            metrics=mock.metrics,
            website_audit=mock.website_audit,
            competitor_analysis=mock.competitor_analysis,
        )
    resolved_payload = await service.resolve_brand_context(payload)
    queries = await service._generate_queries(resolved_payload)
    _, extractions, metrics = await service._audit_som(resolved_payload, queries)
    website_audit = await service.audit_website(str(resolved_payload.website))
    competitor_analysis = await service._analyze_competitors(
        resolved_payload,
        metrics,
        extractions,
        website_audit,
    )
    return CompetitorAnalysisResponse(
        queries=queries,
        metrics=metrics,
        website_audit=website_audit,
        competitor_analysis=competitor_analysis,
    )


@app.post(f"{settings.api_prefix}/generate-content", response_model=GeneratedContentResponse)
async def generate_content(payload: BrandAuditRequest, response: Response) -> GeneratedContentResponse:
    if settings.mock_openai:
        response.headers["X-Mock-Data"] = "1"
        mock = build_mock_full_report(payload)
        return GeneratedContentResponse(
            queries=mock.queries,
            metrics=mock.metrics,
            website_audit=mock.website_audit,
            competitor_analysis=mock.competitor_analysis,
            recommendations=mock.recommendations,
            content_artifacts=mock.content_artifacts,
            executive_summary=mock.executive_summary,
        )
    resolved_payload = await service.resolve_brand_context(payload)
    queries = await service._generate_queries(resolved_payload)
    _, extractions, metrics = await service._audit_som(resolved_payload, queries)
    website_audit = await service.audit_website(str(resolved_payload.website))
    competitor_analysis = await service._analyze_competitors(
        resolved_payload,
        metrics,
        extractions,
        website_audit,
    )
    recommendations, content_artifacts, executive_summary = await service._generate_content(
        resolved_payload,
        metrics,
        website_audit,
        competitor_analysis,
    )
    return GeneratedContentResponse(
        queries=queries,
        metrics=metrics,
        website_audit=website_audit,
        competitor_analysis=competitor_analysis,
        recommendations=recommendations,
        content_artifacts=content_artifacts,
        executive_summary=executive_summary,
    )


@app.post(f"{settings.api_prefix}/full-report", response_model=FullReportResponse)
async def full_report(payload: BrandAuditRequest, response: Response) -> FullReportResponse:
    report = await service.build_full_report(payload)
    if settings.mock_openai:
        response.headers["X-Mock-Data"] = "1"
    return report


@app.get("/{full_path:path}")
async def serve_frontend(full_path: str) -> FileResponse:
    if not frontend_dist.exists():
        raise HTTPException(
            status_code=404,
            detail="Frontend build output not found. Run the frontend build before serving the app.",
        )

    requested_path = (frontend_dist / full_path).resolve()
    if full_path and requested_path.is_file() and frontend_dist in requested_path.parents:
        return FileResponse(requested_path)

    index_file = frontend_dist / "index.html"
    if not index_file.exists():
        raise HTTPException(status_code=404, detail="Frontend index.html not found.")
    return FileResponse(index_file)
