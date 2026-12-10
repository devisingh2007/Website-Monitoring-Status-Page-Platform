"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export interface UptimePieDatum {
  name: string;
  value: number;
  color: string;
}

interface UptimeDonutChartCanvasProps {
  chartData: UptimePieDatum[];
  hasFailures: boolean;
}

/**
 * Renders the Recharts donut chart for monitor uptime vs. downtime.
 */
export default function UptimeDonutChartCanvas({
  chartData,
  hasFailures,
}: UptimeDonutChartCanvasProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={chartData}
          dataKey="value"
          nameKey="name"
          innerRadius={75}
          outerRadius={105}
          paddingAngle={hasFailures ? 4 : 0}
          stroke="none"
        >
          {chartData.map((entry) => (
            <Cell key={entry.name} fill={entry.color} />
          ))}
        </Pie>

        <Tooltip
          formatter={(value, name) => [`${value} checks`, name]}
        />
      </PieChart>
    </ResponsiveContainer>
  );
}
