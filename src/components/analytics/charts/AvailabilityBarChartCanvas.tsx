"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface AvailabilityBarDatum {
  label: string;
  successfulChecks: number;
  failedChecks: number;
}

interface AvailabilityBarChartCanvasProps {
  chartData: AvailabilityBarDatum[];
}

/**
 * Renders the Recharts stacked bar chart of successful vs. failed checks over time.
 */
export default function AvailabilityBarChartCanvas({
  chartData,
}: AvailabilityBarChartCanvasProps) {
  return (
    <div className="mt-5 h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 10, left: -12, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#e2e8f0"
          />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            formatter={(value, name) => [`${value ?? 0} checks`, name]}
          />
          <Legend />
          <Bar
            dataKey="successfulChecks"
            name="Successful"
            stackId="checks"
            fill="#16a34a"
            radius={[0, 0, 0, 0]}
          />
          <Bar
            dataKey="failedChecks"
            name="Failed"
            stackId="checks"
            fill="#ef4444"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
