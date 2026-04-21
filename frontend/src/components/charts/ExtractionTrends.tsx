import { Box, Stack, Typography } from "@mui/material";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { ExtractionItem, Sentiment } from "../../types";
import { chartColors } from "./chartTokens";

interface ExtractionTrendsProps {
  extractions: ExtractionItem[];
}

function sentimentCounts(extractions: ExtractionItem[]) {
  const base: Record<Sentiment, number> = {
    positive: 0,
    neutral: 0,
    negative: 0,
  };
  for (const row of extractions) {
    base[row.sentiment] += 1;
  }
  return [
    { label: "Positive", value: base.positive, color: chartColors.positive },
    { label: "Neutral", value: base.neutral, color: chartColors.neutral },
    { label: "Negative", value: base.negative, color: chartColors.negative },
  ].filter((d) => d.value > 0);
}

export function ExtractionTrends({ extractions }: ExtractionTrendsProps) {
  const lineData = extractions.map((row, index) => ({
    n: index + 1,
    brandPresent: row.brand_present ? 1 : 0,
    query: row.query.length > 48 ? `${row.query.slice(0, 46)}…` : row.query,
  }));

  const sentimentData = sentimentCounts(extractions);

  if (extractions.length === 0) {
    return (
      <Typography color="text.secondary" variant="body2">
        No extraction rows for trend charts.
      </Typography>
    );
  }

  return (
    <Stack spacing={3}>
      <Box>
        <Typography color="text.secondary" variant="body2" sx={{ mb: 1 }}>
          Brand presence by observation (1 = mentioned, 0 = not) across generated queries.
        </Typography>
        <Box sx={{ width: "100%", height: 280 }}>
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={lineData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" />
              <XAxis
                dataKey="n"
                tick={{ fill: chartColors.tick, fontSize: 11 }}
                stroke={chartColors.grid}
                label={{ value: "Observation #", position: "insideBottom", offset: -4, fill: chartColors.tick }}
              />
              <YAxis
                domain={[0, 1]}
                ticks={[0, 1]}
                tick={{ fill: chartColors.tick, fontSize: 11 }}
                stroke={chartColors.grid}
              />
              <Tooltip
                formatter={(value) => [Number(value) === 1 ? "Present" : "Absent", "Brand"]}
                labelFormatter={(label, payload) =>
                  payload?.[0]?.payload?.query ? `Query: ${payload[0].payload.query}` : `Observation ${label}`
                }
                contentStyle={{
                  backgroundColor: "#1e293b",
                  border: `1px solid ${chartColors.grid}`,
                  borderRadius: 8,
                  maxWidth: 360,
                }}
                labelStyle={{ color: chartColors.tick }}
              />
              <Line
                type="stepAfter"
                dataKey="brandPresent"
                stroke={chartColors.secondary}
                strokeWidth={2}
                dot={{ r: 3, fill: chartColors.primary }}
                activeDot={{ r: 5 }}
                name="Brand present"
              />
            </LineChart>
          </ResponsiveContainer>
        </Box>
      </Box>

      {sentimentData.length > 0 ? (
        <Box>
          <Typography color="text.secondary" variant="body2" sx={{ mb: 1 }}>
            Sentiment distribution across extractions.
          </Typography>
          <Box sx={{ width: "100%", height: 220 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={sentimentData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={{ fill: chartColors.tick, fontSize: 12 }} stroke={chartColors.grid} />
                <YAxis allowDecimals={false} tick={{ fill: chartColors.tick, fontSize: 11 }} stroke={chartColors.grid} />
                <Tooltip
                  formatter={(value) => [Number(value ?? 0), "Count"]}
                  contentStyle={{
                    backgroundColor: "#1e293b",
                    border: `1px solid ${chartColors.grid}`,
                    borderRadius: 8,
                  }}
                  labelStyle={{ color: chartColors.tick }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} name="Extractions">
                  {sentimentData.map((entry) => (
                    <Cell key={`sentiment-${entry.label}`} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Box>
        </Box>
      ) : null}
    </Stack>
  );
}
