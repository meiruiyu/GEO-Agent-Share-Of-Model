import { Box, Typography } from "@mui/material";
import type { TooltipProps } from "recharts";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { CompetitorScore } from "../../types";
import { chartColors } from "./chartTokens";

interface CompetitorBarChartProps {
  competitors: CompetitorScore[];
  maxRows?: number;
}

type BarRow = { name: string; fullName: string; score: number; mentions: number };

function CompetitorTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as BarRow;
  return (
    <Box
      sx={{
        bgcolor: "#1e293b",
        border: `1px solid ${chartColors.grid}`,
        borderRadius: 1,
        p: 1,
        maxWidth: 320,
      }}
    >
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
        {row.fullName}
      </Typography>
      <Typography variant="caption" color="text.secondary">
        Score: {row.score.toFixed(2)} · Mentions: {row.mentions}
      </Typography>
    </Box>
  );
}

export function CompetitorBarChart({ competitors, maxRows = 12 }: CompetitorBarChartProps) {
  const rows = [...competitors]
    .sort((a, b) => b.score - a.score)
    .slice(0, maxRows)
    .map((c) => ({
      name: c.name.length > 42 ? `${c.name.slice(0, 40)}…` : c.name,
      fullName: c.name,
      score: c.score,
      mentions: c.mentions,
    }));

  if (rows.length === 0) {
    return (
      <Typography color="text.secondary" variant="body2">
        No competitor scores to chart.
      </Typography>
    );
  }

  return (
    <Box sx={{ width: "100%", height: Math.min(520, 56 + rows.length * 36) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={rows}
          layout="vertical"
          margin={{ top: 8, right: 24, left: 8, bottom: 8 }}
        >
          <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            domain={[0, "auto"]}
            tick={{ fill: chartColors.tick, fontSize: 11 }}
            stroke={chartColors.grid}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={200}
            tick={{ fill: chartColors.tick, fontSize: 11 }}
            stroke={chartColors.grid}
          />
          <Tooltip content={<CompetitorTooltip />} />
          <Bar dataKey="score" radius={[0, 6, 6, 0]} maxBarSize={28}>
            {rows.map((_, index) => (
              <Cell
                key={`cell-${index}`}
                fill={chartColors.barGradient[index % chartColors.barGradient.length]}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </Box>
  );
}
