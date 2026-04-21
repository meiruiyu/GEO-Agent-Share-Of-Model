from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, Field, HttpUrl


class BrandAuditRequest(BaseModel):
    brand_name: str = Field(..., description="The brand being audited.")
    website: HttpUrl | None = Field(default=None, description="The canonical brand website.")
    target_audience: str | None = Field(default=None, description="Who the brand wants to reach.")
    region: str = Field(default="United States")
    industry: str | None = None
    brand_description: str | None = None
    seed_competitors: list[str] = Field(default_factory=list)
    query_count: int = Field(default=6, ge=5, le=10)


class QueryListResponse(BaseModel):
    queries: list[str]


class EvidenceItem(BaseModel):
    provider: Literal["tavily", "perplexity"]
    query: str
    summary: str
    citations: list[str] = Field(default_factory=list)
    raw_answer: str | None = None


class ExtractionItem(BaseModel):
    provider: Literal["tavily", "perplexity"]
    query: str
    brand_present: bool
    sentiment: Literal["positive", "neutral", "negative"]
    ranking: list[str] = Field(default_factory=list)
    preferred_brand: str | None = None
    competitors: list[str] = Field(default_factory=list)
    reasons: list[str] = Field(default_factory=list)


class CompetitorScore(BaseModel):
    name: str
    score: float
    mentions: int


class SomMetrics(BaseModel):
    share_of_model: float
    first_choice_rate: float
    weighted_visibility: float
    total_observations: int
    brand_mentions: int
    positive_sentiment_ratio: float
    competitor_scores: list[CompetitorScore]


class WebsiteAudit(BaseModel):
    homepage_accessible: bool
    crawlable: bool
    has_faq_signals: bool
    has_schema_markup: bool
    has_comparison_signals: bool
    notes: list[str] = Field(default_factory=list)


class CompetitorInsight(BaseModel):
    competitor: str
    why_they_rank: list[str] = Field(default_factory=list)
    recommended_countermove: str


class Recommendation(BaseModel):
    title: str
    impact: Literal["high", "medium", "low"]
    effort: Literal["high", "medium", "low"]
    rationale: str
    next_step: str


class ContentArtifact(BaseModel):
    artifact_type: Literal["comparison_outline", "faq_draft", "wiki_summary"]
    title: str
    content: str


class AuditSomResponse(BaseModel):
    queries: list[str]
    evidence: list[EvidenceItem]
    extractions: list[ExtractionItem]
    metrics: SomMetrics


class CompetitorAnalysisResponse(BaseModel):
    queries: list[str]
    metrics: SomMetrics
    website_audit: WebsiteAudit
    competitor_analysis: list[CompetitorInsight]


class GeneratedContentResponse(BaseModel):
    queries: list[str]
    metrics: SomMetrics
    website_audit: WebsiteAudit
    competitor_analysis: list[CompetitorInsight]
    recommendations: list[Recommendation]
    content_artifacts: list[ContentArtifact]
    executive_summary: str


class FullReportResponse(BaseModel):
    queries: list[str]
    evidence: list[EvidenceItem]
    extractions: list[ExtractionItem]
    metrics: SomMetrics
    website_audit: WebsiteAudit
    competitor_analysis: list[CompetitorInsight]
    recommendations: list[Recommendation]
    content_artifacts: list[ContentArtifact]
    executive_summary: str
