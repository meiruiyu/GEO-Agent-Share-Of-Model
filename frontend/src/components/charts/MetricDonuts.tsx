import { Box, Stack, Typography } from "@mui/material";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { chartColors } from "./chartTokens";

interface MetricDonutsProps {
  shareOfModel: number;
  firstChoiceRate: number;
  weightedVisibility: number;
}

function clampPercent(value: number): number {
  return Math.min(100, Math.max(0, value));
}

function SingleDonut({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  const v = clampPercent(value);
  const data = [
    { name: "value", value: v },
    { name: "rest", value: 100 - v },
  ];

  return (
    <Stack alignItems="center" spacing={1} sx={{ flex: 1, minWidth: 140 }}>
      <Box sx={{ width: "100%", height: 160 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip
              formatter={(val) => [`${Number(val ?? 0).toFixed(1)}%`, label]}
              contentStyle={{
                backgroundColor: "#1e293b",
                border: `1px solid ${chartColors.grid}`,
                borderRadius: 8,
              }}
              labelStyle={{ color: chartColors.tick }}
            />
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              innerRadius={52}
              outerRadius={72}
              startAngle={90}
              endAngle={-270}
              stroke="none"
            >
              <Cell fill={color} />
              <Cell fill={chartColors.track} />
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </Box>
      <Typography color="text.secondary" variant="caption" textAlign="center">
        {label}
      </Typography>
      <Typography fontWeight={700} variant="h5">
        {v.toFixed(1)}%
      </Typography>
    </Stack>
  );
}

export function MetricDonuts({ shareOfModel, firstChoiceRate, weightedVisibility }: MetricDonutsProps) {
  return (
    <Stack
      direction={{ xs: "column", sm: "row" }}
      spacing={3}
      alignItems="stretch"
      justifyContent="space-between"
      sx={{ py: 1 }}
    >
      <SingleDonut label="Share of Model" value={shareOfModel} color={chartColors.primary} />
      <SingleDonut label="First-Choice Rate" value={firstChoiceRate} color={chartColors.secondary} />
      <SingleDonut label="Weighted Visibility" value={weightedVisibility} color={chartColors.accent} />
    </Stack>
  );
}
