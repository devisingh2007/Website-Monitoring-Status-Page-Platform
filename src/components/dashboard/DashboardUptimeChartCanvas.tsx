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

export interface DashboardUptimeChartDatum {
  time: string;
  successfulChecks: number;
  failedChecks: number;
}

interface DashboardUptimeChartCanvasProps {
  chartData: DashboardUptimeChartDatum[];
}

/**
 * Renders the 24-hour area chart on the dashboard without SSR overhead.
 */
export default function DashboardUptimeChartCanvas({
  chartData,
}: DashboardUptimeChartCanvasProps) {
  return (
    <div className="h-72 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={chartData}
          margin={{
            top: 10,
            right: 10,
            left: -15,
            bottom: 0,
          }}
        >
          <defs>
            <linearGradient id="successGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.35} />
              <stop offset="95%" stopColor="#2563eb" stopOpacity={0} />
            </linearGradient>
          </defs>

          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="#e2e8f0"
          />

          <XAxis
            dataKey="time"
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
            minTickGap={25}
          />

          <YAxis
            allowDecimals={false}
            tick={{ fontSize: 11, fill: "#64748b" }}
            tickLine={false}
            axisLine={false}
          />

          <Tooltip
            contentStyle={{
              borderRadius: "12px",
              border: "1px solid #e2e8f0",
              fontSize: "12px",
            }}
            formatter={(value, name) => [value ?? 0, name]}
            labelFormatter={(label) => `Time: ${label}`}
          />

          <Area
            type="monotone"
            dataKey="successfulChecks"
            name="Successful"
            stroke="#2563eb"
            strokeWidth={2}
            fill="url(#successGradient)"
          />

          <Area
            type="monotone"
            dataKey="failedChecks"
            name="Failed"
            stroke="#ef4444"
            strokeWidth={2}
            fill="transparent"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
