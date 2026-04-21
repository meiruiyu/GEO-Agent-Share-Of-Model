export type ImpactLevel = "high" | "medium" | "low";
export type EffortLevel = "high" | "medium" | "low";
export type Sentiment = "positive" | "neutral" | "negative";

export interface BrandAuditRequest {
  brand_name: string;
  website?: string;
  target_audience?: string;
  region?: string;
  industry?: string;
  brand_description?: string;
  seed_competitors: string[];
  query_count: number;
}

export interface EvidenceItem {
  provider: "tavily" | "perplexity";
  query: string;
  summary: string;
  citations: string[];
  raw_answer?: string | null;
}

export interface ExtractionItem {
  provider: "tavily" | "perplexity";
  query: string;
  brand_present: boolean;
  sentiment: Sentiment;
  ranking: string[];
  preferred_brand?: string | null;
  competitors: string[];
  reasons: string[];
}

export interface CompetitorScore {
  name: string;
  score: number;
  mentions: number;
}

export interface SomMetrics {
  share_of_model: number;
  first_choice_rate: number;
  weighted_visibility: number;
  total_observations: number;
  brand_mentions: number;
  positive_sentiment_ratio: number;
  competitor_scores: CompetitorScore[];
}

export interface WebsiteAudit {
  homepage_accessible: boolean;
  crawlable: boolean;
  has_faq_signals: boolean;
  has_schema_markup: boolean;
  has_comparison_signals: boolean;
  notes: string[];
}

export interface CompetitorInsight {
  competitor: string;
  why_they_rank: string[];
  recommended_countermove: string;
}

export interface Recommendation {
  title: string;
  impact: ImpactLevel;
  effort: EffortLevel;
  rationale: string;
  next_step: string;
}

export interface ContentArtifact {
  artifact_type: "comparison_outline" | "faq_draft" | "wiki_summary";
  title: string;
  content: string;
}

export interface FullReportResponse {
  queries: string[];
  evidence: EvidenceItem[];
  extractions: ExtractionItem[];
  metrics: SomMetrics;
  website_audit: WebsiteAudit;
  competitor_analysis: CompetitorInsight[];
  recommendations: Recommendation[];
  content_artifacts: ContentArtifact[];
  executive_summary: string;
}
