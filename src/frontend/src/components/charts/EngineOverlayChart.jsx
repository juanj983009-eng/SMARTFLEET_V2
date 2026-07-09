import React from 'react'
import { ResponsiveContainer, LineChart, CartesianGrid, XAxis, YAxis, Tooltip, Line } from 'recharts'

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white/95 border border-slate-200 shadow-lg rounded-lg p-3 backdrop-blur-sm">
        <div className="text-xs font-semibold text-slate-700 mb-1">{label}</div>
        <div className="flex flex-col gap-1 text-[11px] font-mono">
          {payload.map((item, idx) => (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5" style={{ color: item.color || item.stroke }}>
                <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: item.color || item.stroke }} />
                <span>{item.name}</span>
              </span>
              <span className="font-bold text-slate-900">{item.value}</span>
            </div>
          ))}
        </div>
      </div>
    )
  }
  return null
}

export default function EngineOverlayChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={160}>
      <LineChart data={data} margin={{ top: 4, right: 12, left: -20, bottom: 0 }}>
        <CartesianGrid strokeDasharray="2 4" stroke="#27272a" vertical={false} />
        <XAxis
          dataKey="t"
          tick={{ fill: '#a1a1aa', fontSize: 8, fontFamily: 'var(--font-mono)' }}
          tickLine={false}
          axisLine={false}
          interval={Math.floor(data.length / 8)}
        />
        <YAxis
          yAxisId="rpm"
          orientation="left"
          tick={{ fill: '#a1a1aa', fontSize: 8, fontFamily: 'var(--font-mono)' }}
          tickLine={false}
          axisLine={false}
          domain={[600, 3600]}
        />
        <YAxis
          yAxisId="temp"
          orientation="right"
          tick={{ fill: '#a1a1aa', fontSize: 8, fontFamily: 'var(--font-mono)' }}
          tickLine={false}
          axisLine={false}
          domain={[60, 120]}
          tickFormatter={(v) => `${v}°C`}
        />
        <Tooltip content={<CustomTooltip />} />
        <Line
          yAxisId="rpm"
          type="monotone"
          dataKey="rpm"
          stroke="var(--status-amber)"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
          name="RPM"
        />
        <Line
          yAxisId="temp"
          type="monotone"
          dataKey="temperatura"
          stroke="var(--status-blue)"
          strokeWidth={1.5}
          dot={false}
          isAnimationActive={false}
          name="Coolant °C"
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
