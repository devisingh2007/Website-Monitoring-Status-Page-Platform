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

export interface LatencyComparisonDatum {
  name: string;
  avg: number;
  max: number;
}

interface LatencyComparisonBarChartCanvasProps {
  chartData: LatencyComparisonDatum[];
}

/**
 * Renders the Recharts grouped bar chart comparing endpoint latencies.
 */
export default function LatencyComparisonBarChartCanvas({
  chartData,
}: LatencyComparisonBarChartCanvasProps) {
  return (
    <div className="mt-5 h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          margin={{ top: 10, right: 10, left: -4, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#e2e8f0"
          />
          <XAxis
            dataKey="name"
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}ms`}
          />
          <Tooltip formatter={(value, name) => [`${value ?? 0} ms`, name]} />
          <Legend />
          <Bar
            dataKey="avg"
            name="Average (ms)"
            fill="#2563eb"
            radius={[6, 6, 0, 0]}
          />
          <Bar
            dataKey="max"
            name="Peak (ms)"
            fill="#cbd5e1"
            radius={[6, 6, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
