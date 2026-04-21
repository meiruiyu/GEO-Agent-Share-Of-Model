import { Box, Typography } from "@mui/material";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

import { EvidenceItem } from "../../types";
import { chartColors } from "./chartTokens";

interface EvidenceProviderMixProps {
  evidence: EvidenceItem[];
}

export function EvidenceProviderMix({ evidence }: EvidenceProviderMixProps) {
  let tavily = 0;
  let perplexity = 0;
  for (const row of evidence) {
    if (row.provider === "tavily") tavily += 1;
    else perplexity += 1;
  }

  const data = [
    { name: "Tavily", value: tavily, color: chartColors.primary },
    { name: "Perplexity", value: perplexity, color: chartColors.secondary },
  ].filter((d) => d.value > 0);

  if (data.length === 0) {
    return null;
  }

  return (
    <Box>
      <Typography color="text.secondary" variant="body2" sx={{ mb: 1 }}>
        Evidence items by retrieval provider.
      </Typography>
      <Box sx={{ width: "100%", height: 220 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Tooltip
              formatter={(value) => [Number(value ?? 0), "Items"]}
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
              innerRadius={48}
              outerRadius={80}
              paddingAngle={2}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </Box>
    </Box>
  );
}
