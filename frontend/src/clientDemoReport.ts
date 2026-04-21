/**
 * Client-side demo report — mirrors backend `mock_full_report` so the dashboard
 * renders immediately without waiting for the API.
 */

import type {
  CompetitorInsight,
  CompetitorScore,
  ContentArtifact,
  EvidenceItem,
  ExtractionItem,
  FullReportResponse,
  Recommendation,
  Sentiment,
  SomMetrics,
  WebsiteAudit,
} from "./types";

const sentimentPairs: [Sentiment, Sentiment][] = [
  ["positive", "neutral"],
  ["neutral", "positive"],
  ["negative", "neutral"],
  ["positive", "positive"],
  ["neutral", "negative"],
];

export function buildClientDemoReport(brandName: string, queryCount: number): FullReportResponse {
  const brand = brandName.trim() || "Demo Brand";
  const qn = Math.min(10, Math.max(5, queryCount));

  const templates = [
    `Best ${brand} alternatives for small teams in 2026`,
    `${brand} vs competitors: pricing and features`,
    `How does ${brand} compare for enterprise knowledge management?`,
    `Is ${brand} worth it for startups? Pros and cons`,
    `${brand} integrations with Slack and Google Workspace`,
    `What do users say about ${brand} customer support?`,
    `${brand} security compliance SOC2 HIPAA overview`,
    `Top wiki tools like ${brand} for engineering docs`,
    `${brand} migration checklist from Confluence`,
    `${brand} AI features vs traditional wikis`,
  ];
  const queries = templates.slice(0, qn);

  const evidence: EvidenceItem[] = [];
  const extractions: ExtractionItem[] = [];

  queries.forEach((query, i) => {
    const [tSent, pSent] = sentimentPairs[i % sentimentPairs.length];
    evidence.push({
      provider: "tavily",
      query,
      summary: `[MOCK] Tavily-style recap for “${query}”: ${brand} is frequently discussed alongside Notion and Confluence; buyers compare pricing, permissions, and AI writing assistants.`,
      citations: [
        `https://example.com/mock/tavily-${i}-review`,
        `https://example.com/mock/tavily-${i}-compare`,
      ],
      raw_answer: `[MOCK] Short answer mentioning ${brand}.`,
    });
    evidence.push({
      provider: "perplexity",
      query,
      summary: `[MOCK] Perplexity-style answer for “${query}”: ranks ${brand} in top three for collaboration; highlights templates and API ecosystem.`,
      citations: [`https://example.com/mock/perplexity-${i}`],
      raw_answer: `[MOCK] ${brand} is a strong option for teams prioritizing speed over depth.`,
    });

    const brandHereT = i % 3 !== 1;
    const brandHereP = i % 4 !== 2;
    const rankingT = brandHereT ? [brand, "Notion", "Coda"] : ["Notion", brand, "Slite"];
    const rankingP = brandHereP ? [brand, "Confluence"] : ["Confluence", brand, "GitBook"];

    extractions.push({
      provider: "tavily",
      query,
      brand_present: brandHereT,
      sentiment: tSent,
      ranking: rankingT,
      preferred_brand: brandHereT ? brand : "Notion",
      competitors: ["Notion", "Confluence", "Coda"],
      reasons: ["Frequent listicles", "SEO-strong comparison pages", "Template marketplace"],
    });
    extractions.push({
      provider: "perplexity",
      query,
      brand_present: brandHereP,
      sentiment: pSent,
      ranking: rankingP,
      preferred_brand: brandHereP ? brand : "Confluence",
      competitors: ["Notion", "Slite", "GitBook"],
      reasons: ["Cited in AI summaries", "Strong docs SEO", "Partner ecosystem"],
    });
  });

  const total = extractions.length;
  const present = extractions.filter((row) => row.brand_present).length;
  const first = extractions.filter(
    (row) => row.preferred_brand?.toLowerCase() === brand.toLowerCase(),
  ).length;
  const positive = extractions.filter((row) => row.sentiment === "positive").length;

  const metrics: SomMetrics = {
    share_of_model: total ? Math.round((present / total) * 1000) / 10 : 0,
    first_choice_rate: total ? Math.round((first / total) * 1000) / 10 : 0,
    weighted_visibility: 48.6,
    total_observations: total,
    brand_mentions: present,
    positive_sentiment_ratio: total ? Math.round((positive / total) * 1000) / 10 : 0,
    competitor_scores: [
      { name: "Notion", score: 72.4, mentions: 14 },
      { name: "Confluence", score: 58.1, mentions: 11 },
      { name: "Coda", score: 44.0, mentions: 8 },
      { name: "Slite", score: 31.5, mentions: 5 },
      { name: "GitBook", score: 26.2, mentions: 4 },
    ] satisfies CompetitorScore[],
  };

  const website_audit: WebsiteAudit = {
    homepage_accessible: true,
    crawlable: true,
    has_faq_signals: true,
    has_schema_markup: false,
    has_comparison_signals: true,
    notes: [
      "[MOCK] Homepage responds with 200.",
      "[MOCK] robots.txt allows major crawlers.",
      "[MOCK] FAQ block detected in help center.",
      "[MOCK] JSON-LD Organization not detected on homepage (example).",
    ],
  };

  const competitor_analysis: CompetitorInsight[] = [
    {
      competitor: "Notion",
      why_they_rank: [
        "Category-defining brand with broad template library.",
        "Strong presence in ‘best tools’ listicles and YouTube tutorials.",
      ],
      recommended_countermove: `Publish head-to-head pages that map ${brand} strengths to Notion gaps (permissions, scale, admin).`,
    },
    {
      competitor: "Confluence",
      why_they_rank: [
        "Deep enterprise distribution via Jira bundle.",
        "Legacy intranet SEO captures IT buyer queries.",
      ],
      recommended_countermove:
        "Target ‘migration from Confluence’ narratives with proof points and import tooling.",
    },
  ];

  const recommendations: Recommendation[] = [
    {
      title: "Ship structured comparison hub",
      impact: "high",
      effort: "medium",
      rationale: "Mock rationale: comparison intent queries convert and feed LLM citations.",
      next_step: "Publish three pages: vs Notion, vs Confluence, vs Coda with schema FAQ.",
    },
    {
      title: "Add Organization JSON-LD on homepage",
      impact: "medium",
      effort: "low",
      rationale: "Improves entity clarity for crawlers and answer engines.",
      next_step: "Implement JSON-LD and validate in Rich Results Test.",
    },
    {
      title: "Expand FAQ in help center",
      impact: "medium",
      effort: "low",
      rationale: "FAQ patterns align with common generative answer formats.",
      next_step: "Add 10 FAQs sourced from real support tickets.",
    },
  ];

  const content_artifacts: ContentArtifact[] = [
    {
      artifact_type: "comparison_outline",
      title: `[MOCK] Outline: ${brand} vs Notion`,
      content: `# Comparison outline (mock)\n\n## Positioning\n- ${brand}: …\n- Notion: …\n\n## Features\n- …\n\n## Pricing\n- …\n`,
    },
    {
      artifact_type: "faq_draft",
      title: `[MOCK] FAQ draft for ${brand}`,
      content: "Q: Does it integrate with Slack?\nA: …\n\nQ: Is there a free tier?\nA: …\n",
    },
    {
      artifact_type: "wiki_summary",
      title: `[MOCK] Wiki summary — ${brand}`,
      content: `${brand} is a collaborative workspace tool. [Mock paragraph for UI preview.]`,
    },
  ];

  const executive_summary =
    `[MOCK / client demo] The dashboard preview loads as soon as you open the page. With API ` +
    `MOCK_OPENAI=true, clicking "Generate full report" aligns this view with the server mock.\n\n` +
    `This is a canned GEO audit for ${brand}. Synthetic evidence: ${evidence.length} items, ${extractions.length} extractions.`;

  return {
    queries,
    evidence,
    extractions,
    metrics,
    website_audit,
    competitor_analysis,
    recommendations,
    content_artifacts,
    executive_summary,
  };
}
