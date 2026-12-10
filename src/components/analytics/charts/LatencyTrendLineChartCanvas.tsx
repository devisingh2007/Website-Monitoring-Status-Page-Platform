"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface LatencyTrendDatum {
  label: string;
  avgResponseTime: number | null;
  maxResponseTime?: number | null;
}

interface LatencyTrendLineChartCanvasProps {
  chartData: LatencyTrendDatum[];
  showPeak?: boolean;
  containerClassName?: string;
}

/**
 * Shared Recharts line chart for average and optional peak latency trends.
 */
export default function LatencyTrendLineChartCanvas({
  chartData,
  showPeak = false,
  containerClassName = "h-64 w-full",
}: LatencyTrendLineChartCanvasProps) {
  return (
    <div className={containerClassName}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{ top: 8, right: 10, left: -6, bottom: 0 }}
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
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}ms`}
          />
          <Tooltip
            formatter={(value, name) => [
              value != null ? `${value} ms` : "N/A",
              name,
            ]}
          />
          {showPeak && <Legend />}
          <Line
            type="monotone"
            dataKey="avgResponseTime"
            name={showPeak ? "Avg Response" : "Avg Latency"}
            stroke="#2563eb"
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 5 }}
            connectNulls
          />
          {showPeak && (
            <Line
              type="monotone"
              dataKey="maxResponseTime"
              name="Peak Response"
              stroke="#f59e0b"
              strokeWidth={2}
              strokeDasharray="4 4"
              dot={false}
              connectNulls
            />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
