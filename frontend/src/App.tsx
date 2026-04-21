import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Fab,
  IconButton,
  Link,
  Paper,
  Snackbar,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  Zoom,
  useScrollTrigger,
} from "@mui/material";
import ContentCopyIcon from "@mui/icons-material/ContentCopy";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import KeyboardArrowUpIcon from "@mui/icons-material/KeyboardArrowUp";
import PublicIcon from "@mui/icons-material/Public";
import QueryStatsIcon from "@mui/icons-material/QueryStats";
import TipsAndUpdatesIcon from "@mui/icons-material/TipsAndUpdates";
import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { buildClientDemoReport } from "./clientDemoReport";
import { CompetitorBarChart } from "./components/charts/CompetitorBarChart";
import { EvidenceProviderMix } from "./components/charts/EvidenceProviderMix";
import { ExtractionTrends } from "./components/charts/ExtractionTrends";
import { MetricDonuts } from "./components/charts/MetricDonuts";
import { RecommendationMatrix } from "./components/charts/RecommendationMatrix";
import { WebsiteAuditRadar } from "./components/charts/WebsiteAuditRadar";
import { MetricCard } from "./components/MetricCard";
import { ReportQuickNav } from "./components/ReportQuickNav";
import { SectionCard } from "./components/SectionCard";
import { BrandAuditRequest, FullReportResponse } from "./types";

const RESOLVED_API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL ?? (import.meta.env.DEV ? "http://localhost:8000" : "");

const initialFormState = {
  brand_name: "Notion",
  website: "",
  target_audience: "",
  region: "United States",
  industry: "",
  brand_description: "",
  competitorsText: "",
  query_count: 6,
};

function brandAuditRequestFromFormState(
  state: typeof initialFormState,
): BrandAuditRequest {
  const website = state.website.trim();
  const targetAudience = state.target_audience.trim();
  const region = state.region.trim();
  const industry = state.industry.trim();
  const brandDescription = state.brand_description.trim();
  const seedCompetitors = state.competitorsText
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  return {
    brand_name: state.brand_name.trim(),
    ...(website ? { website } : {}),
    ...(targetAudience ? { target_audience: targetAudience } : {}),
    ...(region ? { region } : {}),
    ...(industry ? { industry } : {}),
    ...(brandDescription ? { brand_description: brandDescription } : {}),
    seed_competitors: seedCompetitors,
    query_count: state.query_count,
  };
}

function levelColor(level: "high" | "medium" | "low"): "success" | "warning" | "default" {
  if (level === "high") {
    return "success";
  }
  if (level === "medium") {
    return "warning";
  }
  return "default";
}

function ScrollTopFab() {
  const trigger = useScrollTrigger({ disableHysteresis: true, threshold: 400 });
  return (
    <Zoom in={trigger}>
      <Fab
        color="secondary"
        size="medium"
        aria-label="Back to top"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        sx={{ position: "fixed", bottom: 24, right: 24, zIndex: 20 }}
      >
        <KeyboardArrowUpIcon />
      </Fab>
    </Zoom>
  );
}

export default function App() {
  const [formState, setFormState] = useState(initialFormState);
  const [report, setReport] = useState<FullReportResponse>(() =>
    buildClientDemoReport(initialFormState.brand_name, initialFormState.query_count),
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [competitorTab, setCompetitorTab] = useState(0);
  const [copySnackOpen, setCopySnackOpen] = useState(false);
  const [copySnackMsg, setCopySnackMsg] = useState("Copied to clipboard.");
  const [backendMockMode, setBackendMockMode] = useState<boolean | null>(null);
  const [lastResponseWasMock, setLastResponseWasMock] = useState(true);
  const serverMockSyncedRef = useRef(false);

  const requestPayload = useMemo<BrandAuditRequest>(
    () => brandAuditRequestFromFormState(formState),
    [formState],
  );

  useEffect(() => {
    let cancelled = false;
    const base = RESOLVED_API_BASE_URL;
    const healthUrl = base ? `${base}/health` : "/health";
    void (async () => {
      try {
        const response = await fetch(healthUrl);
        const body = (await response.json()) as { mock_openai?: string };
        if (!cancelled) {
          setBackendMockMode(body.mock_openai === "true");
        }
      } catch {
        if (!cancelled) setBackendMockMode(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (backendMockMode !== true || serverMockSyncedRef.current) return;
    const controller = new AbortController();
    const payload = brandAuditRequestFromFormState(initialFormState);

    void (async () => {
      try {
        setLoading(true);
        const response = await fetch(`${RESOLVED_API_BASE_URL}/api/full-report`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: controller.signal,
        });
        const isMock = response.headers.get("X-Mock-Data") === "1";
        const responseBody = await response.json();
        if (!response.ok) return;
        if (controller.signal.aborted) return;
        serverMockSyncedRef.current = true;
        setLastResponseWasMock(isMock);
        setReport(responseBody as FullReportResponse);
      } catch {
        /* keep client demo if API unreachable */
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();

    return () => controller.abort();
  }, [backendMockMode]);

  const copyExecutiveSummary = useCallback(async () => {
    if (!report?.executive_summary) return;
    try {
      await navigator.clipboard.writeText(report.executive_summary);
      setCopySnackMsg("Executive summary copied.");
      setCopySnackOpen(true);
    } catch {
      setCopySnackMsg("Could not copy — select text manually.");
      setCopySnackOpen(true);
    }
  }, [report]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${RESOLVED_API_BASE_URL}/api/full-report`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(requestPayload),
      });

      const isMock = response.headers.get("X-Mock-Data") === "1";
      const responseBody = await response.json();
      if (!response.ok) {
        throw new Error(
          typeof responseBody.detail === "string"
            ? responseBody.detail
            : "Request failed.",
        );
      }

      setLastResponseWasMock(isMock);
      setReport(responseBody as FullReportResponse);
    } catch (caughtError) {
      const message =
        caughtError instanceof Error ? caughtError.message : "Unexpected error.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const showMockBanner = backendMockMode === true || lastResponseWasMock;
  const showScrollFab = Boolean(report);

  return (
    <Box sx={{ minHeight: "100vh", py: 6 }}>
      <Container maxWidth="xl">
        <Stack spacing={4}>
          <Paper
            sx={{
              p: { xs: 3, md: 5 },
              background:
                "linear-gradient(135deg, rgba(139,92,246,0.16), rgba(34,211,238,0.10))",
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            <Stack direction={{ xs: "column", md: "row" }} spacing={3} justifyContent="space-between">
              <Stack spacing={2} maxWidth={780}>
                <Typography variant="h3">Audit Share of Model and generate a GEO action plan.</Typography>
                <Typography color="text.secondary" variant="h6">
                  Query Generation → Live Retrieval → Evidence Capture → Entity Extraction
                  → Metrics Computation → Website Audit → Recommendation Generation →
                  Content Artifact Generation → Structured Report
                </Typography>
              </Stack>

              <Stack spacing={1.5} minWidth={{ md: 280 }}>
                <Chip icon={<PublicIcon />} label="Live APIs only" variant="outlined" />
                <Chip icon={<QueryStatsIcon />} label="Tavily + Perplexity + OpenAI" variant="outlined" />
                <Chip icon={<TipsAndUpdatesIcon />} label="CEO-ready consultant report" variant="outlined" />
                {backendMockMode ? (
                  <Chip color="warning" label="Backend: MOCK_OPENAI" variant="filled" />
                ) : null}
              </Stack>
            </Stack>
          </Paper>

          <Box
            sx={{
              display: "grid",
              gap: 3,
              gridTemplateColumns: { xs: "1fr", md: "minmax(320px, 0.95fr) minmax(0, 1.85fr)" },
            }}
          >
            <Box>
              <SectionCard
                title="Run Audit"
                subtitle="Only the company name is required. The system can infer the website, audience, category, and competitors from live web data."
              >
                <Box component="form" onSubmit={handleSubmit}>
                  <Stack spacing={2}>
                    <TextField
                      label="Brand name"
                      value={formState.brand_name}
                      onChange={(event) =>
                        setFormState((previous) => ({
                          ...previous,
                          brand_name: event.target.value,
                        }))
                      }
                      required
                    />
                    <Typography color="text.secondary" variant="body2">
                      Leave the rest blank if you want the app to auto-fill brand context from live sources.
                    </Typography>
                    <Accordion disableGutters sx={{ bgcolor: "transparent", boxShadow: "none" }}>
                      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
                        <Typography variant="subtitle2">Advanced context (optional)</Typography>
                      </AccordionSummary>
                      <AccordionDetails sx={{ px: 0 }}>
                        <Stack spacing={2}>
                          <TextField
                            label="Website"
                            placeholder="Optional. If blank, inferred automatically."
                            value={formState.website}
                            onChange={(event) =>
                              setFormState((previous) => ({
                                ...previous,
                                website: event.target.value,
                              }))
                            }
                          />
                          <TextField
                            label="Target audience"
                            placeholder="Optional. Helps with better query generation."
                            value={formState.target_audience}
                            onChange={(event) =>
                              setFormState((previous) => ({
                                ...previous,
                                target_audience: event.target.value,
                              }))
                            }
                            multiline
                            minRows={2}
                          />
                          <TextField
                            label="Region"
                            value={formState.region}
                            onChange={(event) =>
                              setFormState((previous) => ({
                                ...previous,
                                region: event.target.value,
                              }))
                            }
                          />
                          <TextField
                            label="Industry"
                            value={formState.industry}
                            onChange={(event) =>
                              setFormState((previous) => ({
                                ...previous,
                                industry: event.target.value,
                              }))
                            }
                          />
                          <TextField
                            label="Brand description"
                            value={formState.brand_description}
                            onChange={(event) =>
                              setFormState((previous) => ({
                                ...previous,
                                brand_description: event.target.value,
                              }))
                            }
                            multiline
                            minRows={3}
                          />
                          <TextField
                            label="Seed competitors"
                            helperText="Comma separated"
                            value={formState.competitorsText}
                            onChange={(event) =>
                              setFormState((previous) => ({
                                ...previous,
                                competitorsText: event.target.value,
                              }))
                            }
                          />
                          <TextField
                            label="Query count"
                            type="number"
                            inputProps={{ min: 5, max: 10 }}
                            value={formState.query_count}
                            onChange={(event) =>
                              setFormState((previous) => ({
                                ...previous,
                                query_count: Number(event.target.value),
                              }))
                            }
                          />
                        </Stack>
                      </AccordionDetails>
                    </Accordion>
                    <Button disabled={loading} size="large" type="submit" variant="contained">
                      {loading ? "Running live audit..." : "Generate full report"}
                    </Button>
                    {error ? <Alert severity="error">{error}</Alert> : null}
                  </Stack>
                </Box>
              </SectionCard>
            </Box>

            <Box>
              <Stack spacing={3}>
                {showMockBanner ? (
                  <Alert severity="warning" variant="outlined">
                    <strong>Demo / mock data:</strong> a sample report loads immediately in the browser. If the API
                    has <code>MOCK_OPENAI=true</code>, the UI syncs once with the server-side canned response. Use
                    real API keys and turn mock off for live retrieval and model output.
                  </Alert>
                ) : null}

                <Box id="section-metrics">
                  <SectionCard
                    title="Performance overview"
                    subtitle="Ring gauges for core GEO scores. Supplementary KPIs below."
                  >
                    {report ? (
                      <MetricDonuts
                        shareOfModel={report.metrics.share_of_model}
                        firstChoiceRate={report.metrics.first_choice_rate}
                        weightedVisibility={report.metrics.weighted_visibility}
                      />
                    ) : (
                      <Typography color="text.secondary" variant="body2">
                        Run an audit to populate Share of Model, First-Choice Rate, and Weighted Visibility.
                      </Typography>
                    )}
                  </SectionCard>
                </Box>

                <Box
                  sx={{
                    display: "grid",
                    gap: 2,
                    gridTemplateColumns: { xs: "1fr", md: "repeat(4, minmax(0, 1fr))" },
                  }}
                >
                  <Box>
                    <MetricCard
                      label="Total observations"
                      value={report ? String(report.metrics.total_observations) : "--"}
                      caption="Evidence points processed end-to-end"
                    />
                  </Box>
                  <Box>
                    <MetricCard
                      label="Brand mentions"
                      value={report ? String(report.metrics.brand_mentions) : "--"}
                      caption="Counted mentions across AI answers"
                    />
                  </Box>
                  <Box>
                    <MetricCard
                      label="Positive sentiment"
                      value={report ? `${report.metrics.positive_sentiment_ratio}%` : "--"}
                      caption="Share of positive sentiment signals"
                    />
                  </Box>
                  <Box>
                    <MetricCard
                      label="Audit queries"
                      value={report ? String(report.queries.length) : "--"}
                      caption="Category prompts used in this run"
                    />
                  </Box>
                </Box>

                <Box id="section-summary">
                  <SectionCard
                    title="Executive Summary"
                    subtitle="A concise story for judges, marketers, and SEO/GEO teams."
                  >
                    <Stack direction="row" alignItems="flex-start" justifyContent="space-between" spacing={1}>
                      <Typography color="text.secondary" sx={{ whiteSpace: "pre-wrap", flex: 1 }}>
                        {report?.executive_summary ??
                          "Run a report to generate a live consultant-style summary with metrics, evidence, and next steps."}
                      </Typography>
                      {report?.executive_summary ? (
                        <Tooltip title="Copy summary">
                          <IconButton
                            color="secondary"
                            aria-label="Copy executive summary"
                            onClick={copyExecutiveSummary}
                            size="small"
                          >
                            <ContentCopyIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      ) : null}
                    </Stack>
                  </SectionCard>
                </Box>

                {report ? (
                  <>
                    <ReportQuickNav />

                    <Box
                      id="section-queries"
                      sx={{
                        display: "grid",
                        gap: 3,
                        gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" },
                      }}
                    >
                      <Box>
                        <SectionCard
                          title="Queries"
                          subtitle="Brand-agnostic, category-level prompts generated for the audit."
                        >
                          <Stack spacing={1.5}>
                            {report.queries.map((query) => (
                              <Paper key={query} sx={{ p: 1.5, bgcolor: "rgba(255,255,255,0.02)" }}>
                                <Typography variant="body2">{query}</Typography>
                              </Paper>
                            ))}
                          </Stack>
                        </SectionCard>
                      </Box>

                      <Box>
                        <SectionCard
                          title="Website Audit"
                          subtitle="Quick digital-presence checks that influence GEO readiness."
                        >
                          <Stack direction="row" flexWrap="wrap" gap={1}>
                            <Chip
                              color={report.website_audit.homepage_accessible ? "success" : "error"}
                              label={`Homepage ${report.website_audit.homepage_accessible ? "Accessible" : "Blocked"}`}
                            />
                            <Chip
                              color={report.website_audit.crawlable ? "success" : "warning"}
                              label={`Crawlability ${report.website_audit.crawlable ? "Good" : "Needs review"}`}
                            />
                            <Chip
                              color={report.website_audit.has_faq_signals ? "success" : "default"}
                              label={`FAQ ${report.website_audit.has_faq_signals ? "Detected" : "Missing"}`}
                            />
                            <Chip
                              color={report.website_audit.has_schema_markup ? "success" : "default"}
                              label={`Schema ${report.website_audit.has_schema_markup ? "Detected" : "Missing"}`}
                            />
                            <Chip
                              color={report.website_audit.has_comparison_signals ? "success" : "default"}
                              label={`Comparison ${report.website_audit.has_comparison_signals ? "Detected" : "Missing"}`}
                            />
                          </Stack>
                          <WebsiteAuditRadar audit={report.website_audit} />
                          <Divider />
                          <Stack spacing={1}>
                            {report.website_audit.notes.map((note, index) => (
                              <Typography color="text.secondary" key={`${note}-${index}`} variant="body2">
                                {note}
                              </Typography>
                            ))}
                          </Stack>
                        </SectionCard>
                      </Box>
                    </Box>

                    <Box id="section-competitors">
                      <SectionCard
                        title="Competitor Visibility"
                        subtitle={`Weighted competitor presence extracted from live answers. Showing ${report.metrics.competitor_scores.length} competitors.`}
                      >
                        <Tabs
                          value={competitorTab}
                          onChange={(_, value) => setCompetitorTab(value)}
                          sx={{ mb: 2, minHeight: 40 }}
                          variant="scrollable"
                          scrollButtons="auto"
                        >
                          <Tab label="Bar chart" />
                          <Tab label="Data table" />
                        </Tabs>
                        {competitorTab === 0 ? (
                          <CompetitorBarChart competitors={report.metrics.competitor_scores} />
                        ) : (
                          <TableContainer
                            component={Paper}
                            sx={{ bgcolor: "rgba(255,255,255,0.02)", maxHeight: 420 }}
                          >
                            <Table size="small" stickyHeader>
                              <TableHead>
                                <TableRow>
                                  <TableCell sx={{ minWidth: 260 }}>Competitor</TableCell>
                                  <TableCell sx={{ minWidth: 120 }}>Weighted Score</TableCell>
                                  <TableCell sx={{ minWidth: 100 }}>Mentions</TableCell>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {report.metrics.competitor_scores.map((competitor) => (
                                  <TableRow key={competitor.name}>
                                    <TableCell
                                      sx={{
                                        whiteSpace: "normal",
                                        wordBreak: "break-word",
                                      }}
                                    >
                                      {competitor.name}
                                    </TableCell>
                                    <TableCell>{competitor.score}</TableCell>
                                    <TableCell>{competitor.mentions}</TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </TableContainer>
                        )}
                      </SectionCard>
                    </Box>

                    <Box id="section-extractions">
                      <SectionCard
                        title="Extraction trends"
                        subtitle="How often the brand appears across observations, plus sentiment mix."
                      >
                        <ExtractionTrends extractions={report.extractions} />
                      </SectionCard>
                    </Box>

                    <Box
                      id="section-actions"
                      sx={{
                        display: "grid",
                        gap: 3,
                        gridTemplateColumns: { xs: "1fr", lg: "repeat(2, minmax(0, 1fr))" },
                      }}
                    >
                      <Box>
                        <SectionCard
                          title="Competitor Analysis"
                          subtitle="Why competitors rank and how the brand can respond."
                        >
                          <Stack spacing={2}>
                            {report.competitor_analysis.map((item) => (
                              <Paper key={item.competitor} sx={{ p: 2, bgcolor: "rgba(255,255,255,0.02)" }}>
                                <Stack spacing={1.5}>
                                  <Typography variant="subtitle1">{item.competitor}</Typography>
                                  <Typography color="text.secondary" variant="body2">
                                    Why they rank
                                  </Typography>
                                  <Stack spacing={0.75}>
                                    {item.why_they_rank.map((reason) => (
                                      <Typography
                                        key={reason}
                                        sx={{ whiteSpace: "normal", wordBreak: "break-word" }}
                                        variant="body2"
                                      >
                                        • {reason}
                                      </Typography>
                                    ))}
                                  </Stack>
                                  <Typography
                                    color="text.secondary"
                                    sx={{ whiteSpace: "normal", wordBreak: "break-word" }}
                                    variant="body2"
                                  >
                                    {item.recommended_countermove}
                                  </Typography>
                                </Stack>
                              </Paper>
                            ))}
                          </Stack>
                        </SectionCard>
                      </Box>

                      <Box>
                        <SectionCard
                          title="Prioritized Recommendations"
                          subtitle="High-impact GEO actions you can explain clearly in the demo."
                        >
                          <RecommendationMatrix recommendations={report.recommendations} />
                          <Stack spacing={2}>
                            {report.recommendations.map((item) => (
                              <Paper key={item.title} sx={{ p: 2, bgcolor: "rgba(255,255,255,0.02)" }}>
                                <Stack spacing={1.5}>
                                  <Stack direction="row" spacing={1} flexWrap="wrap">
                                    <Chip color={levelColor(item.impact)} label={`Impact: ${item.impact}`} />
                                    <Chip color={levelColor(item.effort)} label={`Effort: ${item.effort}`} variant="outlined" />
                                  </Stack>
                                  <Typography variant="subtitle1">{item.title}</Typography>
                                  <Typography color="text.secondary" variant="body2">
                                    {item.rationale}
                                  </Typography>
                                  <Typography variant="body2">{item.next_step}</Typography>
                                </Stack>
                              </Paper>
                            ))}
                          </Stack>
                        </SectionCard>
                      </Box>
                    </Box>

                    <Box id="section-artifacts">
                      <SectionCard
                        title="Generated Content Artifacts"
                        subtitle="Auto-generated assets you can show in the pitch."
                      >
                        <Stack spacing={2}>
                          {report.content_artifacts.map((artifact) => (
                            <Paper key={artifact.title} sx={{ p: 2, bgcolor: "rgba(255,255,255,0.02)" }}>
                              <Stack spacing={1}>
                                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                                  <Typography variant="subtitle1">{artifact.title}</Typography>
                                  <Chip label={artifact.artifact_type} size="small" variant="outlined" />
                                </Stack>
                                <Typography
                                  color="text.secondary"
                                  sx={{ whiteSpace: "pre-wrap" }}
                                  variant="body2"
                                >
                                  {artifact.content}
                                </Typography>
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                      </SectionCard>
                    </Box>

                    <Box id="section-evidence">
                      <SectionCard
                        title="Raw Evidence"
                        subtitle="Transparent citations and snippets for judge-facing credibility."
                      >
                        <EvidenceProviderMix evidence={report.evidence} />
                        <Divider sx={{ my: 2 }} />
                        <Stack spacing={2}>
                          {report.evidence.map((item, index) => (
                            <Paper
                              key={`${item.provider}-${item.query}-${index}`}
                              sx={{ p: 2, bgcolor: "rgba(255,255,255,0.02)" }}
                            >
                              <Stack spacing={1.5}>
                                <Stack direction="row" spacing={1} flexWrap="wrap" alignItems="center">
                                  <Chip label={item.provider} size="small" />
                                  <Typography variant="subtitle2">{item.query}</Typography>
                                </Stack>
                                <Typography color="text.secondary" variant="body2">
                                  {item.summary}
                                </Typography>
                                <Stack spacing={0.5}>
                                  {item.citations.map((citation) => (
                                    <Link
                                      color="secondary.main"
                                      href={citation}
                                      key={citation}
                                      rel="noreferrer"
                                      target="_blank"
                                      underline="hover"
                                    >
                                      {citation}
                                    </Link>
                                  ))}
                                </Stack>
                              </Stack>
                            </Paper>
                          ))}
                        </Stack>
                      </SectionCard>
                    </Box>
                  </>
                ) : null}
              </Stack>
            </Box>
          </Box>
        </Stack>
      </Container>
      <Snackbar
        open={copySnackOpen}
        autoHideDuration={4000}
        onClose={() => setCopySnackOpen(false)}
        message={copySnackMsg}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
      />
      {showScrollFab ? <ScrollTopFab /> : null}
    </Box>
  );
}
