import React from 'react'
import { ResponsiveContainer, AreaChart, CartesianGrid, XAxis, YAxis, Tooltip, Area } from 'recharts'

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
              <span className="font-bold text-slate-900">{item.value}%</span>
            </div>
          ))}
        </div>
      </div>
    )
  }
  return null
}

export default function FuelDegradationChart({ data }) {
  return (
    <ResponsiveContainer width="100%" height={140}>
      <AreaChart data={data} margin={{ top: 4, right: 12, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="fuelGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor="var(--status-green)" stopOpacity={0.15} />
            <stop offset="95%" stopColor="var(--status-green)" stopOpacity={0.01} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="2 4" stroke="#27272a" vertical={false} />
        <XAxis
          dataKey="t"
          tick={{ fill: '#a1a1aa', fontSize: 8, fontFamily: 'var(--font-mono)' }}
          tickLine={false}
          axisLine={false}
          interval={Math.floor(data.length / 8)}
        />
        <YAxis
          tick={{ fill: '#a1a1aa', fontSize: 8, fontFamily: 'var(--font-mono)' }}
          tickLine={false}
          axisLine={false}
          domain={[0, 100]}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip content={<CustomTooltip />} />
        <Area
          type="monotone"
          dataKey="combustible"
          stroke="var(--status-green)"
          strokeWidth={1.5}
          fill="url(#fuelGrad)"
          dot={false}
          isAnimationActive={false}
          name="Fuel Level"
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}
