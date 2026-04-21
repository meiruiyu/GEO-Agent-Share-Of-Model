from __future__ import annotations

import asyncio
import json
import re
from collections import defaultdict
from typing import Any
from urllib.parse import urlparse

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, Field, HttpUrl

from app.config import Settings
from app.services.mock_full_report import build_mock_full_report
from app.schemas import (
    BrandAuditRequest,
    CompetitorInsight,
    CompetitorScore,
    ContentArtifact,
    EvidenceItem,
    ExtractionItem,
    FullReportResponse,
    Recommendation,
    SomMetrics,
    WebsiteAudit,
)


class InferredBrandContext(BaseModel):
    website: HttpUrl
    target_audience: str
    industry: str | None = None
    brand_description: str | None = None
    seed_competitors: list[str] = Field(default_factory=list)


class GeoAgentService:
    def __init__(self, settings: Settings) -> None:
        self.settings = settings
        self.timeout = httpx.Timeout(settings.request_timeout_seconds)

    async def generate_queries(self, payload: BrandAuditRequest) -> list[str]:
        payload = await self.resolve_brand_context(payload)
        return await self._generate_queries(payload)

    async def resolve_brand_context(self, payload: BrandAuditRequest) -> BrandAuditRequest:
        if payload.website and payload.target_audience:
            return payload

        self._require_key("OPENAI_API_KEY", self.settings.openai_api_key)
        self._require_key("TAVILY_API_KEY", self.settings.tavily_api_key)

        context = await self._search_tavily_context(payload.brand_name)
        top_urls = [
            item.get("url", "").strip()
            for item in context.get("results", [])
            if isinstance(item, dict) and item.get("url")
        ]
        context_snippets = [
            {
                "title": item.get("title", ""),
                "url": item.get("url", ""),
                "content": item.get("content", ""),
            }
            for item in context.get("results", [])
            if isinstance(item, dict)
        ]
        prompt = f"""
Infer the missing structured brand context for a GEO audit.
Return strict JSON in the following shape:
{{
  "website": "https://example.com",
  "target_audience": "string",
  "industry": "string",
  "brand_description": "string",
  "seed_competitors": ["string"]
}}

Requirements:
- Use the supplied brand as the primary entity
- Prefer the official canonical company website
- Keep target_audience concise and practical for buyer-intent query generation
- Return 3 to 5 real competitors when possible
- Do not invent facts that are unsupported by the provided search evidence

Brand: {payload.brand_name}
Existing website: {payload.website or "Not provided"}
Existing target audience: {payload.target_audience or "Not provided"}
Existing industry: {payload.industry or "Not provided"}
Existing brand description: {payload.brand_description or "Not provided"}
Existing competitors: {payload.seed_competitors or "Not provided"}

Tavily answer:
{context.get("answer", "")}

Tavily search evidence:
{context_snippets}
"""
        response = await self._call_openai_json(
            system_prompt="You resolve brand metadata from live web evidence. Return only valid JSON.",
            user_prompt=prompt,
        )

        fallback_url = self._pick_best_website(top_urls)
        response["website"] = payload.website or response.get("website") or fallback_url
        response["target_audience"] = payload.target_audience or response.get("target_audience") or (
            f"Customers evaluating {payload.brand_name} and its category"
        )
        response["industry"] = payload.industry or response.get("industry")
        response["brand_description"] = payload.brand_description or response.get("brand_description")
        response["seed_competitors"] = payload.seed_competitors or response.get("seed_competitors") or []

        inferred = InferredBrandContext.model_validate(response)
        return BrandAuditRequest(
            brand_name=payload.brand_name,
            website=inferred.website,
            target_audience=inferred.target_audience,
            region=payload.region,
            industry=inferred.industry,
            brand_description=inferred.brand_description,
            seed_competitors=inferred.seed_competitors,
            query_count=payload.query_count,
        )

    async def _generate_queries(self, payload: BrandAuditRequest) -> list[str]:
        self._require_key("OPENAI_API_KEY", self.settings.openai_api_key)
        prompt = f"""
You are a GEO strategist creating high-intent discovery prompts for AI-search auditing.
Return strict JSON with a single key called "queries" containing {payload.query_count} unique strings.

Use the brand only to infer the company's category, use case, and market context.
Do not mention the brand name, website domain, or known competitor names in any query.
Every query must sound like a neutral, category-level search that a real buyer would type when they do not yet know which brand to choose.

Brand to infer context from: {payload.brand_name}
Website: {payload.website}
Target audience: {payload.target_audience}
Region: {payload.region}
Industry: {payload.industry or "Not provided"}
Brand description: {payload.brand_description or "Not provided"}
Known competitors: {", ".join(payload.seed_competitors) if payload.seed_competitors else "None provided"}

The queries should reveal:
- buying intent
- category discovery
- competitor comparison
- alternatives
- best tools / best providers / best services
- fit for the target audience
- Do not include branded terms
- Favor category phrases, use cases, jobs-to-be-done, and buyer intent
"""
        response = await self._call_openai_json(
            system_prompt="Return only valid JSON.",
            user_prompt=prompt,
        )
        queries = response.get("queries", [])
        if not isinstance(queries, list) or len(queries) < 5:
            raise HTTPException(status_code=502, detail="OpenAI did not return enough audit queries.")
        banned_terms = [
            payload.brand_name.strip().lower(),
            str(payload.website).replace("https://", "").replace("http://", "").strip("/").lower(),
            *[name.strip().lower() for name in payload.seed_competitors if name.strip()],
        ]
        cleaned_queries = [
            str(item).strip()
            for item in queries
            if str(item).strip()
            and not any(term and term in str(item).strip().lower() for term in banned_terms)
        ]
        if len(cleaned_queries) < 5:
            raise HTTPException(
                status_code=502,
                detail="OpenAI returned branded queries; try again or provide clearer industry context.",
            )
        return cleaned_queries[: payload.query_count]

    async def audit_som(
        self,
        payload: BrandAuditRequest,
        queries: list[str],
    ) -> tuple[list[EvidenceItem], list[ExtractionItem], SomMetrics]:
        payload = await self.resolve_brand_context(payload)
        return await self._audit_som(payload, queries)

    async def _audit_som(
        self,
        payload: BrandAuditRequest,
        queries: list[str],
    ) -> tuple[list[EvidenceItem], list[ExtractionItem], SomMetrics]:
        evidence = await self._collect_evidence(payload, queries)
        extractions = await self._extract_entities(payload, evidence)
        metrics = self._compute_metrics(payload, extractions)
        return evidence, extractions, metrics

    async def analyze_competitors(
        self,
        payload: BrandAuditRequest,
        metrics: SomMetrics,
        extractions: list[ExtractionItem],
        website_audit: WebsiteAudit,
    ) -> list[CompetitorInsight]:
        payload = await self.resolve_brand_context(payload)
        return await self._analyze_competitors(payload, metrics, extractions, website_audit)

    async def _analyze_competitors(
        self,
        payload: BrandAuditRequest,
        metrics: SomMetrics,
        extractions: list[ExtractionItem],
        website_audit: WebsiteAudit,
    ) -> list[CompetitorInsight]:
        self._require_key("OPENAI_API_KEY", self.settings.openai_api_key)
        top_competitors = [item.name for item in metrics.competitor_scores[:5]]
        prompt = f"""
Analyze why competitors rank for this brand in AI search.
Return strict JSON in the form:
{{
  "insights": [
    {{
      "competitor": "string",
      "why_they_rank": ["string"],
      "recommended_countermove": "string"
    }}
  ]
}}

Brand: {payload.brand_name}
Website: {payload.website}
Target audience: {payload.target_audience}
Top competitors: {top_competitors}
Website audit: {website_audit.model_dump()}
Evidence extractions: {[item.model_dump() for item in extractions]}
"""
        response = await self._call_openai_json(
            system_prompt="You are a senior growth consultant. Return only valid JSON.",
            user_prompt=prompt,
        )
        items = response.get("insights", [])
        if not isinstance(items, list):
            raise HTTPException(status_code=502, detail="Competitor analysis response was malformed.")
        return [CompetitorInsight.model_validate(item) for item in items]

    async def generate_content(
        self,
        payload: BrandAuditRequest,
        metrics: SomMetrics,
        website_audit: WebsiteAudit,
        competitor_analysis: list[CompetitorInsight],
    ) -> tuple[list[Recommendation], list[ContentArtifact], str]:
        payload = await self.resolve_brand_context(payload)
        return await self._generate_content(payload, metrics, website_audit, competitor_analysis)

    async def _generate_content(
        self,
        payload: BrandAuditRequest,
        metrics: SomMetrics,
        website_audit: WebsiteAudit,
        competitor_analysis: list[CompetitorInsight],
    ) -> tuple[list[Recommendation], list[ContentArtifact], str]:
        self._require_key("OPENAI_API_KEY", self.settings.openai_api_key)
        prompt = f"""
You are generating a CEO-ready GEO action plan.
Return strict JSON in the following shape:
{{
  "executive_summary": "string",
  "recommendations": [
    {{
      "title": "string",
      "impact": "high|medium|low",
      "effort": "high|medium|low",
      "rationale": "string",
      "next_step": "string"
    }}
  ],
  "content_artifacts": [
    {{
      "artifact_type": "comparison_outline|faq_draft|wiki_summary",
      "title": "string",
      "content": "string"
    }}
  ]
}}

Brand: {payload.brand_name}
Website: {payload.website}
Target audience: {payload.target_audience}
Metrics: {metrics.model_dump()}
Website audit: {website_audit.model_dump()}
Competitor analysis: {[item.model_dump() for item in competitor_analysis]}

Requirements:
- prioritize actions for a 9-hour hackathon demo
- keep recommendations concrete and high leverage
- generate exactly 3 recommendations
- generate exactly 3 content artifacts
"""
        response = await self._call_openai_json(
            system_prompt="You are a strategic GEO consultant. Return only valid JSON.",
            user_prompt=prompt,
        )
        recommendations = [
            Recommendation.model_validate(item) for item in response.get("recommendations", [])
        ]
        artifacts = [
            ContentArtifact.model_validate(item) for item in response.get("content_artifacts", [])
        ]
        summary = str(response.get("executive_summary", "")).strip()
        if not summary:
            raise HTTPException(status_code=502, detail="Executive summary was empty.")
        return recommendations, artifacts, summary

    async def audit_website(self, website: str) -> WebsiteAudit:
        notes: list[str] = []
        homepage_accessible = False
        crawlable = False
        has_faq_signals = False
        has_schema_markup = False
        has_comparison_signals = False

        async with httpx.AsyncClient(timeout=self.timeout, follow_redirects=True) as client:
            try:
                homepage_response = await client.get(website)
                homepage_accessible = homepage_response.status_code < 400
                html = homepage_response.text.lower()
                has_faq_signals = ("faq" in html) or ("frequently asked questions" in html)
                has_schema_markup = ("application/ld+json" in html) or ("schema.org" in html)
                has_comparison_signals = any(
                    token in html for token in ["comparison", "compare", "alternative", "alternatives", " vs "]
                )
                notes.append(f"Homepage returned HTTP {homepage_response.status_code}.")
            except Exception as exc:
                notes.append(f"Homepage request failed: {exc}")

            robots_url = website.rstrip("/") + "/robots.txt"
            try:
                robots_response = await client.get(robots_url)
                robots_text = robots_response.text.lower()
                crawlable = robots_response.status_code < 400 and "disallow: /" not in robots_text
                notes.append(f"robots.txt returned HTTP {robots_response.status_code}.")
            except Exception as exc:
                notes.append(f"robots.txt request failed: {exc}")

            sitemap_url = website.rstrip("/") + "/sitemap.xml"
            try:
                sitemap_response = await client.get(sitemap_url)
                if sitemap_response.status_code < 400:
                    notes.append("sitemap.xml is available.")
                else:
                    notes.append(f"sitemap.xml returned HTTP {sitemap_response.status_code}.")
            except Exception as exc:
                notes.append(f"sitemap.xml request failed: {exc}")

        return WebsiteAudit(
            homepage_accessible=homepage_accessible,
            crawlable=crawlable,
            has_faq_signals=has_faq_signals,
            has_schema_markup=has_schema_markup,
            has_comparison_signals=has_comparison_signals,
            notes=notes,
        )

    async def build_full_report(self, payload: BrandAuditRequest) -> FullReportResponse:
        if self.settings.mock_openai:
            return build_mock_full_report(payload)
        resolved_payload = await self.resolve_brand_context(payload)
        queries = await self._generate_queries(resolved_payload)
        evidence, extractions, metrics = await self._audit_som(resolved_payload, queries)
        website_audit = await self.audit_website(str(resolved_payload.website))
        competitor_analysis = await self._analyze_competitors(
            resolved_payload,
            metrics,
            extractions,
            website_audit,
        )
        recommendations, artifacts, executive_summary = await self._generate_content(
            resolved_payload,
            metrics,
            website_audit,
            competitor_analysis,
        )
        return FullReportResponse(
            queries=queries,
            evidence=evidence,
            extractions=extractions,
            metrics=metrics,
            website_audit=website_audit,
            competitor_analysis=competitor_analysis,
            recommendations=recommendations,
            content_artifacts=artifacts,
            executive_summary=executive_summary,
        )

    async def _search_tavily_context(self, brand_name: str) -> dict[str, Any]:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                "https://api.tavily.com/search",
                json={
                    "api_key": self.settings.tavily_api_key,
                    "query": (
                        f"{brand_name} official website company overview target customers competitors"
                    ),
                    "topic": "general",
                    "search_depth": "advanced",
                    "max_results": self.settings.tavily_max_results,
                    "include_answer": True,
                    "include_images": False,
                    "include_raw_content": False,
                },
            )
        self._raise_for_status(response, "Tavily brand context lookup failed")
        return response.json()

    async def _collect_evidence(
        self,
        payload: BrandAuditRequest,
        queries: list[str],
    ) -> list[EvidenceItem]:
        self._require_key("TAVILY_API_KEY", self.settings.tavily_api_key)
        self._require_key("PERPLEXITY_API_KEY", self.settings.perplexity_api_key)

        tasks: list[asyncio.Task[EvidenceItem]] = []
        for query in queries:
            tasks.append(asyncio.create_task(self._search_tavily(query)))
            tasks.append(asyncio.create_task(self._search_perplexity(query, payload)))
        return await asyncio.gather(*tasks)

    async def _extract_entities(
        self,
        payload: BrandAuditRequest,
        evidence_items: list[EvidenceItem],
    ) -> list[ExtractionItem]:
        tasks = [
            asyncio.create_task(self._extract_single(payload, evidence_item))
            for evidence_item in evidence_items
        ]
        return await asyncio.gather(*tasks)

    async def _search_tavily(self, query: str) -> EvidenceItem:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                "https://api.tavily.com/search",
                json={
                    "api_key": self.settings.tavily_api_key,
                    "query": query,
                    "topic": "general",
                    "search_depth": "advanced",
                    "max_results": self.settings.tavily_max_results,
                    "include_answer": True,
                    "include_images": False,
                    "include_raw_content": False,
                },
            )
        self._raise_for_status(response, "Tavily search failed")
        data = response.json()
        citations = [item.get("url", "") for item in data.get("results", []) if item.get("url")]
        snippets = [
            f"{item.get('title', 'Untitled')}: {item.get('content', '')}"
            for item in data.get("results", [])
        ]
        answer = str(data.get("answer", "")).strip()
        summary = "\n".join(part for part in [answer, *snippets[:3]] if part).strip()
        return EvidenceItem(
            provider="tavily",
            query=query,
            summary=summary or "No summary returned.",
            citations=self._dedupe(citations),
            raw_answer=answer or None,
        )

    async def _search_perplexity(
        self,
        query: str,
        payload: BrandAuditRequest,
    ) -> EvidenceItem:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                "https://api.perplexity.ai/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.settings.perplexity_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self.settings.perplexity_model,
                    "messages": [
                        {
                            "role": "system",
                            "content": (
                                "Answer as an AI search engine. Be explicit about which brands "
                                "best satisfy the query and why."
                            ),
                        },
                        {
                            "role": "user",
                            "content": (
                                f"Brand under audit: {payload.brand_name}\n"
                                f"Target audience: {payload.target_audience}\n"
                                f"Region: {payload.region}\n"
                                f"Question: {query}"
                            ),
                        },
                    ],
                    "temperature": 0.2,
                },
            )
        self._raise_for_status(response, "Perplexity search failed")
        data = response.json()
        content = (
            data.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
        )
        citations = [item for item in data.get("citations", []) if isinstance(item, str)]
        return EvidenceItem(
            provider="perplexity",
            query=query,
            summary=str(content).strip(),
            citations=self._dedupe(citations),
            raw_answer=str(content).strip() or None,
        )

    async def _extract_single(
        self,
        payload: BrandAuditRequest,
        evidence_item: EvidenceItem,
    ) -> ExtractionItem:
        self._require_key("OPENAI_API_KEY", self.settings.openai_api_key)
        prompt = f"""
Extract GEO audit signals from the evidence below.
Return strict JSON in the following shape:
{{
  "provider": "tavily|perplexity",
  "query": "string",
  "brand_present": true,
  "sentiment": "positive|neutral|negative",
  "ranking": ["brand names in ranked order"],
  "preferred_brand": "single best answer brand or null",
  "competitors": ["string"],
  "reasons": ["string"]
}}

Brand under audit: {payload.brand_name}
Known competitors: {payload.seed_competitors}
Evidence provider: {evidence_item.provider}
Query: {evidence_item.query}
Evidence summary:
{evidence_item.summary}
"""
        response = await self._call_openai_json(
            system_prompt="You are extracting structured search-visibility signals. Return only valid JSON.",
            user_prompt=prompt,
        )
        response["provider"] = evidence_item.provider
        response["query"] = evidence_item.query
        return ExtractionItem.model_validate(response)

    def _compute_metrics(
        self,
        payload: BrandAuditRequest,
        extractions: list[ExtractionItem],
    ) -> SomMetrics:
        total = len(extractions)
        positive = sum(1 for item in extractions if item.sentiment == "positive")
        target_aliases = self._target_aliases(payload.brand_name, str(payload.website))

        weighted_scores: dict[str, float] = defaultdict(float)
        mention_counts: dict[str, int] = defaultdict(int)
        display_names: dict[str, str] = {}
        position_weights = {1: 1.0, 2: 0.7, 3: 0.5, 4: 0.35, 5: 0.25}
        preferred_weight = 1.25
        total_available_weight = 0.0
        target_brand_weight = 0.0
        first_choice_hits = 0
        brand_presence_hits = 0

        for extraction in extractions:
            if extraction.preferred_brand:
                preferred_key = self._brand_key(extraction.preferred_brand)
                if preferred_key:
                    weighted_scores[preferred_key] += preferred_weight
                    mention_counts[preferred_key] += 1
                    display_names.setdefault(preferred_key, extraction.preferred_brand.strip())
                    total_available_weight += preferred_weight
                    if self._is_target_brand(preferred_key, target_aliases):
                        target_brand_weight += preferred_weight
                        first_choice_hits += 1

            matched_target_in_observation = False
            for index, name in enumerate(extraction.ranking[:5], start=1):
                key = self._brand_key(name)
                if not key:
                    continue
                weight = position_weights.get(index, 0.2)
                weighted_scores[key] += weight
                mention_counts[key] += 1
                display_names.setdefault(key, name.strip())
                total_available_weight += weight
                if self._is_target_brand(key, target_aliases):
                    target_brand_weight += weight
                    matched_target_in_observation = True

            if not matched_target_in_observation and extraction.preferred_brand:
                preferred_key = self._brand_key(extraction.preferred_brand)
                matched_target_in_observation = self._is_target_brand(preferred_key, target_aliases)

            if matched_target_in_observation:
                brand_presence_hits += 1

        competitor_scores = [
            CompetitorScore(
                name=display_names.get(name, name),
                score=round(score, 2),
                mentions=mention_counts[name],
            )
            for name, score in sorted(weighted_scores.items(), key=lambda item: item[1], reverse=True)
            if not self._is_target_brand(name, target_aliases)
        ]

        return SomMetrics(
            share_of_model=round((brand_presence_hits / total) * 100, 1) if total else 0.0,
            first_choice_rate=round((first_choice_hits / total) * 100, 1) if total else 0.0,
            weighted_visibility=round((target_brand_weight / total_available_weight) * 100, 1)
            if total_available_weight
            else 0.0,
            total_observations=total,
            brand_mentions=brand_presence_hits,
            positive_sentiment_ratio=round((positive / total) * 100, 1) if total else 0.0,
            competitor_scores=competitor_scores,
        )

    async def _call_openai_json(self, system_prompt: str, user_prompt: str) -> dict[str, Any]:
        async with httpx.AsyncClient(timeout=self.timeout) as client:
            response = await client.post(
                "https://api.openai.com/v1/chat/completions",
                headers={
                    "Authorization": f"Bearer {self.settings.openai_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": self.settings.openai_model,
                    "response_format": {"type": "json_object"},
                    "temperature": 0.2,
                    "messages": [
                        {"role": "system", "content": system_prompt},
                        {"role": "user", "content": user_prompt},
                    ],
                },
            )
        self._raise_for_status(response, "OpenAI request failed")
        data = response.json()
        content = (
            data.get("choices", [{}])[0]
            .get("message", {})
            .get("content", "")
        )
        return self._parse_json_content(str(content))

    def _parse_json_content(self, content: str) -> dict[str, Any]:
        try:
            return json.loads(content)
        except json.JSONDecodeError:
            match = re.search(r"\{.*\}", content, re.DOTALL)
            if not match:
                raise HTTPException(status_code=502, detail="Model returned invalid JSON.")
            try:
                return json.loads(match.group(0))
            except json.JSONDecodeError as exc:
                raise HTTPException(status_code=502, detail="Model returned unparsable JSON.") from exc

    def _raise_for_status(self, response: httpx.Response, message: str) -> None:
        if response.status_code >= 400:
            detail = f"{message}: HTTP {response.status_code} - {response.text[:400]}"
            raise HTTPException(status_code=502, detail=detail)

    def _require_key(self, key_name: str, value: str | None) -> None:
        if not value:
            raise HTTPException(status_code=500, detail=f"Missing required environment variable: {key_name}")

    def _dedupe(self, items: list[str]) -> list[str]:
        seen: set[str] = set()
        ordered: list[str] = []
        for item in items:
            normalized = item.strip()
            if normalized and normalized not in seen:
                seen.add(normalized)
                ordered.append(normalized)
        return ordered

    def _brand_key(self, value: str | None) -> str:
        if not value:
            return ""
        normalized = re.sub(r"[^a-z0-9]+", " ", value.lower()).strip()
        return re.sub(r"\s+", " ", normalized)

    def _target_aliases(self, brand_name: str, website: str) -> set[str]:
        aliases: set[str] = set()
        brand_key = self._brand_key(brand_name)
        if brand_key:
            aliases.add(brand_key)
            aliases.add(brand_key.replace(" ", ""))

        hostname = urlparse(website).netloc.lower()
        hostname = hostname.removeprefix("www.")
        domain_root = hostname.split(".")[0]
        domain_key = self._brand_key(domain_root)
        if domain_key:
            aliases.add(domain_key)
            aliases.add(domain_key.replace(" ", ""))
        return aliases

    def _is_target_brand(self, candidate: str, aliases: set[str]) -> bool:
        if not candidate:
            return False
        condensed = candidate.replace(" ", "")
        return candidate in aliases or condensed in aliases

    def _pick_best_website(self, urls: list[str]) -> str | None:
        for url in urls:
            parsed = urlparse(url)
            if not parsed.scheme or not parsed.netloc:
                continue
            if any(blocked in parsed.netloc for blocked in ["linkedin.com", "wikipedia.org", "facebook.com"]):
                continue
            return f"{parsed.scheme}://{parsed.netloc}"
        return None
