"use client";

import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";

export interface AvailabilityPieDatum {
  name: string;
  value: number;
  color: string;
}

interface AvailabilityDonutChartCanvasProps {
  pieData: AvailabilityPieDatum[];
  hasFailures: boolean;
}

/**
 * Renders the Recharts donut chart for pass/fail check distribution.
 */
export default function AvailabilityDonutChartCanvas({
  pieData,
  hasFailures,
}: AvailabilityDonutChartCanvasProps) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <PieChart>
        <Pie
          data={pieData}
          dataKey="value"
          nameKey="name"
          innerRadius={65}
          outerRadius={92}
          paddingAngle={hasFailures ? 4 : 0}
          stroke="none"
        >
          {pieData.map((entry) => (
            <Cell key={entry.name} fill={entry.color} />
          ))}
        </Pie>
        <Tooltip formatter={(value, name) => [`${value ?? 0} checks`, name]} />
      </PieChart>
    </ResponsiveContainer>
  );
}
