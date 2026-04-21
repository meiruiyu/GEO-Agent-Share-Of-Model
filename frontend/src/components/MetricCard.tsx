import { Card, CardContent, Stack, Typography } from "@mui/material";

interface MetricCardProps {
  label: string;
  value: string;
  caption?: string;
}

export function MetricCard({ label, value, caption }: MetricCardProps) {
  return (
    <Card sx={{ height: "100%" }}>
      <CardContent>
        <Stack spacing={1}>
          <Typography color="text.secondary" variant="body2">
            {label}
          </Typography>
          <Typography variant="h4">{value}</Typography>
          {caption ? (
            <Typography color="text.secondary" variant="body2">
              {caption}
            </Typography>
          ) : null}
        </Stack>
      </CardContent>
    </Card>
  );
}
