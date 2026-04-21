import { Chip, Paper, Stack } from "@mui/material";
import type { ReactElement } from "react";
import ArticleIcon from "@mui/icons-material/Article";
import BarChartIcon from "@mui/icons-material/BarChart";
import DonutLargeIcon from "@mui/icons-material/DonutLarge";
import FactCheckIcon from "@mui/icons-material/FactCheck";
import LightbulbIcon from "@mui/icons-material/Lightbulb";
import MultilineChartIcon from "@mui/icons-material/MultilineChart";
import SummarizeIcon from "@mui/icons-material/Summarize";
import TrackChangesIcon from "@mui/icons-material/TrackChanges";

const sections: { id: string; label: string; icon: ReactElement }[] = [
  { id: "section-metrics", label: "Metrics", icon: <DonutLargeIcon sx={{ fontSize: 18 }} /> },
  { id: "section-summary", label: "Summary", icon: <SummarizeIcon sx={{ fontSize: 18 }} /> },
  { id: "section-queries", label: "Queries & site", icon: <TrackChangesIcon sx={{ fontSize: 18 }} /> },
  { id: "section-competitors", label: "Competitors", icon: <BarChartIcon sx={{ fontSize: 18 }} /> },
  { id: "section-extractions", label: "Extractions", icon: <MultilineChartIcon sx={{ fontSize: 18 }} /> },
  { id: "section-actions", label: "Actions", icon: <LightbulbIcon sx={{ fontSize: 18 }} /> },
  { id: "section-artifacts", label: "Content", icon: <ArticleIcon sx={{ fontSize: 18 }} /> },
  { id: "section-evidence", label: "Evidence", icon: <FactCheckIcon sx={{ fontSize: 18 }} /> },
];

function scrollToId(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

export function ReportQuickNav() {
  return (
    <Paper
      elevation={0}
      sx={{
        position: "sticky",
        top: 16,
        zIndex: 10,
        p: 1.5,
        mb: 2,
        border: "1px solid rgba(255,255,255,0.08)",
        background: "rgba(15,23,42,0.85)",
        backdropFilter: "blur(10px)",
      }}
    >
      <Stack direction="row" spacing={1} useFlexGap flexWrap="wrap" alignItems="center" sx={{ rowGap: 1 }}>
        {sections.map((s) => (
          <Chip
            key={s.id}
            icon={s.icon}
            label={s.label}
            onClick={() => scrollToId(s.id)}
            size="small"
            variant="outlined"
            sx={{ borderColor: "rgba(255,255,255,0.12)" }}
          />
        ))}
      </Stack>
    </Paper>
  );
}
