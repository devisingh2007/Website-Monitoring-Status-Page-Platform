"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ResponseTimeChartDatum {
  time: string;
  responseTime: number;
}

interface ResponseTimeLineChartCanvasProps {
  chartData: ResponseTimeChartDatum[];
  showDots: boolean;
}

/**
 * Renders the Recharts line chart for monitor response times.
 */
export default function ResponseTimeLineChartCanvas({
  chartData,
  showDots,
}: ResponseTimeLineChartCanvasProps) {
  return (
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={chartData}
          margin={{
            top: 10,
            right: 15,
            left: 0,
            bottom: 10,
          }}
        >
          <CartesianGrid strokeDasharray="3 3" vertical={false} />

          <XAxis
            dataKey="time"
            tick={{ fontSize: 11 }}
            minTickGap={30}
          />

          <YAxis
            tick={{ fontSize: 11 }}
            width={55}
            tickFormatter={(value) => `${value} ms`}
          />

          <Tooltip
            formatter={(value) => [`${value} ms`, "Response Time"]}
          />

          <Line
            type="monotone"
            dataKey="responseTime"
            stroke="#2563eb"
            strokeWidth={2.5}
            dot={showDots}
            activeDot={{ r: 6 }}
            connectNulls
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
