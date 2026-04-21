import { Box, Typography } from "@mui/material";
import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";

import { EffortLevel, ImpactLevel, Recommendation } from "../../types";
import { chartColors } from "./chartTokens";

interface RecommendationMatrixProps {
  recommendations: Recommendation[];
}

const impactToNum: Record<ImpactLevel, number> = { high: 3, medium: 2, low: 1 };
const effortToNum: Record<EffortLevel, number> = { high: 3, medium: 2, low: 1 };

export function RecommendationMatrix({ recommendations }: RecommendationMatrixProps) {
  const data = recommendations.map((rec, index) => ({
    x: effortToNum[rec.effort],
    y: impactToNum[rec.impact],
    title: rec.title.length > 40 ? `${rec.title.slice(0, 38)}…` : rec.title,
    fullTitle: rec.title,
    key: `${rec.title}-${index}`,
  }));

  if (data.length === 0) {
    return null;
  }

  return (
    <Box>
      <Typography color="text.secondary" variant="body2" sx={{ mb: 1 }}>
        Impact vs effort (higher Y = higher impact; higher X = higher effort). Prioritize top-left quadrant.
      </Typography>
      <Box sx={{ width: "100%", height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 8, right: 16, bottom: 8, left: 8 }}>
            <CartesianGrid stroke={chartColors.grid} strokeDasharray="3 3" />
            <XAxis
              type="number"
              dataKey="x"
              name="Effort"
              domain={[0.5, 3.5]}
              ticks={[1, 2, 3]}
              tickFormatter={(v) => (v === 1 ? "Low" : v === 2 ? "Med" : "High")}
              tick={{ fill: chartColors.tick, fontSize: 11 }}
              stroke={chartColors.grid}
              label={{ value: "Effort", position: "bottom", offset: 0, fill: chartColors.tick }}
            />
            <YAxis
              type="number"
              dataKey="y"
              name="Impact"
              domain={[0.5, 3.5]}
              ticks={[1, 2, 3]}
              tickFormatter={(v) => (v === 1 ? "Low" : v === 2 ? "Med" : "High")}
              tick={{ fill: chartColors.tick, fontSize: 11 }}
              stroke={chartColors.grid}
              label={{ value: "Impact", angle: -90, position: "insideLeft", fill: chartColors.tick }}
            />
            <ZAxis range={[80, 80]} />
            <Tooltip
              cursor={{ strokeDasharray: "3 3" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const p = payload[0].payload as { fullTitle: string; x: number; y: number };
                return (
                  <Box
                    sx={{
                      bgcolor: "#1e293b",
                      border: `1px solid ${chartColors.grid}`,
                      borderRadius: 1,
                      p: 1.5,
                      maxWidth: 320,
                    }}
                  >
                    <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                      {p.fullTitle}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      Impact: {p.y === 3 ? "high" : p.y === 2 ? "medium" : "low"} · Effort:{" "}
                      {p.x === 3 ? "high" : p.x === 2 ? "medium" : "low"}
                    </Typography>
                  </Box>
                );
              }}
            />
            <Scatter name="Recommendations" data={data} fill={chartColors.secondary} />
          </ScatterChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}
