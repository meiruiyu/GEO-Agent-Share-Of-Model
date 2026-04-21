import { Box, Typography } from "@mui/material";
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

import { WebsiteAudit } from "../../types";
import { chartColors } from "./chartTokens";

interface WebsiteAuditRadarProps {
  audit: WebsiteAudit;
}

export function WebsiteAuditRadar({ audit }: WebsiteAuditRadarProps) {
  const data = [
    { subject: "Homepage", score: audit.homepage_accessible ? 100 : 0, full: "Reachable" },
    { subject: "Crawlable", score: audit.crawlable ? 100 : 0, full: "Bots can crawl" },
    { subject: "FAQ signals", score: audit.has_faq_signals ? 100 : 0, full: "FAQ content" },
    { subject: "Schema", score: audit.has_schema_markup ? 100 : 0, full: "Structured data" },
    { subject: "Comparison", score: audit.has_comparison_signals ? 100 : 0, full: "Comparison pages" },
  ];

  return (
    <Box>
      <Typography color="text.secondary" variant="body2" sx={{ mb: 1 }}>
        GEO readiness signals (100 = signal detected / good).
      </Typography>
      <Box sx={{ width: "100%", height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <RadarChart cx="50%" cy="50%" outerRadius="75%" data={data}>
            <PolarGrid stroke={chartColors.grid} />
            <PolarAngleAxis dataKey="subject" tick={{ fill: chartColors.tick, fontSize: 11 }} />
            <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fill: chartColors.tick, fontSize: 10 }} />
            <Tooltip
              formatter={(value) => [`${Number(value ?? 0)}%`, "Score"]}
              labelFormatter={(_l, payload) => payload?.[0]?.payload?.full ?? _l}
              contentStyle={{
                backgroundColor: "#1e293b",
                border: `1px solid ${chartColors.grid}`,
                borderRadius: 8,
              }}
              labelStyle={{ color: chartColors.tick }}
            />
            <Radar
              name="Readiness"
              dataKey="score"
              stroke={chartColors.primary}
              fill={chartColors.primary}
              fillOpacity={0.35}
            />
          </RadarChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}
