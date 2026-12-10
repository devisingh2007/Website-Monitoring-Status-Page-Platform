"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface UptimeAreaDatum {
  label: string;
  uptimePercentage: number | null;
}

interface UptimeAreaChartCanvasProps {
  chartData: UptimeAreaDatum[];
  gradientId: string;
  strokeWidth?: number;
  containerClassName?: string;
}

/**
 * Shared Recharts area chart for uptime percentage trends.
 */
export default function UptimeAreaChartCanvas({
  chartData,
  gradientId,
  strokeWidth = 2,
  containerClassName = "h-64 w-full",
}: UptimeAreaChartCanvasProps) {
  return (
    <div className={containerClassName}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{ top: 8, right: 10, left: -12, bottom: 0 }}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#16a34a" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#16a34a" stopOpacity={0} />
            </linearGradient>
          </defs>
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
            domain={[0, 100]}
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}%`}
          />
          <Tooltip
            formatter={(value) => [
              value != null ? `${value}%` : "No checks",
              "Uptime",
            ]}
          />
          <Area
            type="monotone"
            dataKey="uptimePercentage"
            stroke="#16a34a"
            strokeWidth={strokeWidth}
            fill={`url(#${gradientId})`}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
