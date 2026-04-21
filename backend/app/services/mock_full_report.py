"""Static FullReportResponse for MOCK_OPENAI=1 — no external APIs."""

from __future__ import annotations

from typing import Literal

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

Sentiment = Literal["positive", "neutral", "negative"]


def build_mock_full_report(payload: BrandAuditRequest) -> FullReportResponse:
    brand = payload.brand_name.strip() or "Demo Brand"
    qn = max(5, min(10, payload.query_count))

    templates = [
        f"Best {brand} alternatives for small teams in 2026",
        f"{brand} vs competitors: pricing and features",
        f"How does {brand} compare for enterprise knowledge management?",
        f"Is {brand} worth it for startups? Pros and cons",
        f"{brand} integrations with Slack and Google Workspace",
        f"What do users say about {brand} customer support?",
        f"{brand} security compliance SOC2 HIPAA overview",
        f"Top wiki tools like {brand} for engineering docs",
        f"{brand} migration checklist from Confluence",
        f"{brand} AI features vs traditional wikis",
    ]
    queries = templates[:qn]

    evidence: list[EvidenceItem] = []
    extractions: list[ExtractionItem] = []
    sentiment_pairs: list[tuple[Sentiment, Sentiment]] = [
        ("positive", "neutral"),
        ("neutral", "positive"),
        ("negative", "neutral"),
        ("positive", "positive"),
        ("neutral", "negative"),
    ]

    for i, query in enumerate(queries):
        t_sent, p_sent = sentiment_pairs[i % len(sentiment_pairs)]
        evidence.append(
            EvidenceItem(
                provider="tavily",
                query=query,
                summary=(
                    f"[MOCK] Tavily-style recap for “{query}”: {brand} is frequently discussed alongside "
                    "Notion and Confluence; buyers compare pricing, permissions, and AI writing assistants."
                ),
                citations=[
                    f"https://example.com/mock/tavily-{i}-review",
                    f"https://example.com/mock/tavily-{i}-compare",
                ],
                raw_answer=f"[MOCK] Short answer mentioning {brand}.",
            ),
        )
        evidence.append(
            EvidenceItem(
                provider="perplexity",
                query=query,
                summary=(
                    f"[MOCK] Perplexity-style answer for “{query}”: ranks {brand} in top three for "
                    "collaboration; highlights templates and API ecosystem."
                ),
                citations=[
                    f"https://example.com/mock/perplexity-{i}",
                ],
                raw_answer=f"[MOCK] {brand} is a strong option for teams prioritizing speed over depth.",
            ),
        )

        brand_here_t = i % 3 != 1
        brand_here_p = i % 4 != 2
        ranking_t = [brand, "Notion", "Coda"] if brand_here_t else ["Notion", brand, "Slite"]
        ranking_p = [brand, "Confluence"] if brand_here_p else ["Confluence", brand, "GitBook"]

        extractions.append(
            ExtractionItem(
                provider="tavily",
                query=query,
                brand_present=brand_here_t,
                sentiment=t_sent,
                ranking=ranking_t,
                preferred_brand=brand if brand_here_t else "Notion",
                competitors=["Notion", "Confluence", "Coda"],
                reasons=["Frequent listicles", "SEO-strong comparison pages", "Template marketplace"],
            ),
        )
        extractions.append(
            ExtractionItem(
                provider="perplexity",
                query=query,
                brand_present=brand_here_p,
                sentiment=p_sent,
                ranking=ranking_p,
                preferred_brand=brand if brand_here_p else "Confluence",
                competitors=["Notion", "Slite", "GitBook"],
                reasons=["Cited in AI summaries", "Strong docs SEO", "Partner ecosystem"],
            ),
        )

    total = len(extractions)
    present = sum(1 for row in extractions if row.brand_present)
    first = sum(
        1
        for row in extractions
        if row.preferred_brand and row.preferred_brand.lower() == brand.lower()
    )
    positive = sum(1 for row in extractions if row.sentiment == "positive")

    metrics = SomMetrics(
        share_of_model=round((present / total) * 100, 1) if total else 0.0,
        first_choice_rate=round((first / total) * 100, 1) if total else 0.0,
        weighted_visibility=48.6,
        total_observations=total,
        brand_mentions=present,
        positive_sentiment_ratio=round((positive / total) * 100, 1) if total else 0.0,
        competitor_scores=[
            CompetitorScore(name="Notion", score=72.4, mentions=14),
            CompetitorScore(name="Confluence", score=58.1, mentions=11),
            CompetitorScore(name="Coda", score=44.0, mentions=8),
            CompetitorScore(name="Slite", score=31.5, mentions=5),
            CompetitorScore(name="GitBook", score=26.2, mentions=4),
        ],
    )

    website_audit = WebsiteAudit(
        homepage_accessible=True,
        crawlable=True,
        has_faq_signals=True,
        has_schema_markup=False,
        has_comparison_signals=True,
        notes=[
            "[MOCK] Homepage responds with 200.",
            "[MOCK] robots.txt allows major crawlers.",
            "[MOCK] FAQ block detected in help center.",
            "[MOCK] JSON-LD Organization not detected on homepage (example).",
        ],
    )

    competitor_analysis = [
        CompetitorInsight(
            competitor="Notion",
            why_they_rank=[
                "Category-defining brand with broad template library.",
                "Strong presence in ‘best tools’ listicles and YouTube tutorials.",
            ],
            recommended_countermove=f"Publish head-to-head pages that map {brand} strengths to Notion gaps (permissions, scale, admin).",
        ),
        CompetitorInsight(
            competitor="Confluence",
            why_they_rank=[
                "Deep enterprise distribution via Jira bundle.",
                "Legacy intranet SEO captures IT buyer queries.",
            ],
            recommended_countermove="Target ‘migration from Confluence’ narratives with proof points and import tooling.",
        ),
    ]

    recommendations = [
        Recommendation(
            title="Ship structured comparison hub",
            impact="high",
            effort="medium",
            rationale="Mock rationale: comparison intent queries convert and feed LLM citations.",
            next_step="Publish three pages: vs Notion, vs Confluence, vs Coda with schema FAQ.",
        ),
        Recommendation(
            title="Add Organization JSON-LD on homepage",
            impact="medium",
            effort="low",
            rationale="Improves entity clarity for crawlers and answer engines.",
            next_step="Implement JSON-LD and validate in Rich Results Test.",
        ),
        Recommendation(
            title="Expand FAQ in help center",
            impact="medium",
            effort="low",
            rationale="FAQ patterns align with common generative answer formats.",
            next_step="Add 10 FAQs sourced from real support tickets.",
        ),
    ]

    content_artifacts = [
        ContentArtifact(
            artifact_type="comparison_outline",
            title=f"[MOCK] Outline: {brand} vs Notion",
            content=(
                f"# Comparison outline (mock)\n\n## Positioning\n- {brand}: …\n- Notion: …\n\n"
                "## Features\n- …\n\n## Pricing\n- …\n"
            ),
        ),
        ContentArtifact(
            artifact_type="faq_draft",
            title=f"[MOCK] FAQ draft for {brand}",
            content="Q: Does it integrate with Slack?\nA: …\n\nQ: Is there a free tier?\nA: …\n",
        ),
        ContentArtifact(
            artifact_type="wiki_summary",
            title=f"[MOCK] Wiki summary — {brand}",
            content=f"{brand} is a collaborative workspace tool. [Mock paragraph for UI preview.]",
        ),
    ]

    executive_summary = (
        f"[MOCK DATA — set MOCK_OPENAI=0 and real keys for live results]\n\n"
        f"This is a canned GEO audit for **{brand}**. Share of model and extraction charts reflect "
        f"the synthetic evidence above ({len(evidence)} items, {len(extractions)} extractions). "
        "Use it to exercise the dashboard without OpenAI, Tavily, or Perplexity."
    )

    return FullReportResponse(
        queries=queries,
        evidence=evidence,
        extractions=extractions,
        metrics=metrics,
        website_audit=website_audit,
        competitor_analysis=competitor_analysis,
        recommendations=recommendations,
        content_artifacts=content_artifacts,
        executive_summary=executive_summary,
    )
