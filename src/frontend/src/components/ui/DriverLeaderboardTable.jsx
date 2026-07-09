import React, { useState, useRef, useEffect } from 'react'
import { LineChart, Line, ResponsiveContainer, Tooltip } from 'recharts'
import ScoreRing from './ScoreRing'

/* ─── Colour helpers ────────────────────────────────────────────────────── */
/* ─── Colour helpers ────────────────────────────────────────────────────── */
const rankMeta = (rank) => {
  if (rank === 1) return { cls: 'bg-amber-50 text-amber-700 border-amber-200 shadow-sm' }
  if (rank === 2) return { cls: 'bg-slate-50 text-slate-600 border-slate-200 shadow-sm' }
  if (rank === 3) return { cls: 'bg-orange-50 text-orange-700 border-orange-200 shadow-sm' }
  return { cls: 'bg-slate-50/50 border-slate-100 text-slate-400' }
}

const brakingColor = (v) => v === 0 ? '#10b981' : v <= 3 ? '#f59e0b' : '#ef4444'
const idleColor    = (v) => v <= 10 ? '#10b981' : v <= 25 ? '#f59e0b' : '#ef4444'
const scoreColor   = (s) => s >= 80 ? '#10b981' : s >= 60 ? '#f59e0b' : '#ef4444'

/* ─── Driver initials helper ─── */
const getInitials = (name) => {
  return name.split(' ').map(n => n[0]).join('').toUpperCase()
}

/* ─── Deterministic sparkline from driver seed ──────────────────────────── */
function generateSparkline(driver) {
  const seed   = driver.score + driver.harshBraking * 7 + driver.idleMin * 3
  const points = []
  let val = driver.score
  for (let i = 0; i < 14; i++) {
    const jitter = ((seed * (i + 1) * 13) % 17) - 8
    val = Math.max(0, Math.min(100, val + jitter))
    points.push({ i, v: Math.round(val) })
  }
  return points
}

/* ─── Collapsible accordion detail panel ──────────────────────────────────── */
function ExpandedPanel({ driver }) {
  const sparkData  = generateSparkline(driver)
  const lineColor  = scoreColor(driver.score)

  const stats = [
    { label: 'Speeding Events',   value: driver.harshBraking + 1, unit: 'total',   color: '#dc2626' },
    { label: 'Idle Time Today',   value: driver.idleMin,          unit: 'min',     color: idleColor(driver.idleMin) },
    { label: 'Safety Score',      value: driver.score,            unit: '/ 100',   color: scoreColor(driver.score) },
    { label: 'Active Routes',     value: 3,                       unit: 'today',   color: '#2563eb' },
    { label: 'Distance Driven',   value: (driver.score * 4 + 120) + ' km', unit: '',  color: '#475569' },
    { label: 'Fuel Efficiency',   value: (8.2 - driver.harshBraking * 0.3).toFixed(1) + ' L', unit: '/100km', color: '#10b981' },
  ]

  return (
    <tr>
      <td colSpan={6} style={{ padding: 0 }}>
        <div
          className="px-5 pt-3 pb-4 border-b border-slate-100"
          style={{
            background: 'linear-gradient(180deg, rgba(16,185,129,0.03) 0%, transparent 100%)',
            animation: 'expandDown 0.18s ease-out both',
          }}
        >
          <div className="flex gap-4 items-start">

            {/* Stat mini-cards */}
            <div className="grid grid-cols-3 gap-2 flex-1">
              {stats.map(s => (
                <div
                  key={s.label}
                  className="rounded-lg px-3 py-2 border bg-white border-slate-200 shadow-sm"
                >
                  <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase mb-1">{s.label}</div>
                  <div className="text-[14px] font-bold mono leading-none" style={{ color: s.color }}>
                    {s.value}<span className="text-xs text-slate-600 font-normal ml-1">{s.unit}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Sparkline */}
            <div
              className="w-[200px] shrink-0 rounded-lg border p-2.5 bg-white border-slate-200 shadow-sm"
            >
              <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase mb-2">
                Safety Score · 14-day trend
              </div>
              <ResponsiveContainer width="100%" height={50}>
                <LineChart data={sparkData} margin={{ top: 2, right: 4, left: 4, bottom: 2 }}>
                  <Tooltip
                    contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 9, padding: '3px 8px', fontFamily: 'var(--font-mono)', boxShadow: '0 2px 4px rgba(0,0,0,0.05)' }}
                    itemStyle={{ color: lineColor }}
                    formatter={v => [v, 'Score']}
                    labelFormatter={() => ''}
                  />
                  <Line
                    type="monotone"
                    dataKey="v"
                    stroke={lineColor}
                    strokeWidth={1.5}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
              <div className="flex justify-between mt-1">
                <span className="text-[8px] mono text-slate-500">-14d</span>
                <span className="text-[8px] mono font-semibold" style={{ color: lineColor }}>Today: {sparkData[sparkData.length - 1].v}</span>
              </div>
            </div>
          </div>

          {/* MongoDB source hint */}
          <div className="mt-2.5 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[8px] text-slate-500 mono tracking-wider">
              Source: MongoDB behavioral_events · driver_id: {driver.truck}
            </span>
          </div>
        </div>
      </td>
    </tr>
  )
}

/* ─── Main table component ─────────────────────────────────────────────── */
export default function DriverLeaderboardTable({ drivers, sortBy, sortDir, onSort }) {
  const [expanded, setExpanded] = useState(null)

  const toggle = (rank) => setExpanded(prev => prev === rank ? null : rank)

  return (
    <>
      <style>{`
        @keyframes expandDown {
          from { opacity: 0; transform: translateY(-6px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-slate-100 bg-slate-50">
            {[
              { key: null,           label: '#' },
              { key: null,           label: 'Driver' },
              { key: null,           label: 'Truck' },
              { key: 'harshBraking', label: 'Harsh Braking' },
              { key: 'idleMin',      label: 'Idle Time' },
              { key: 'score',        label: 'Safety Score' },
            ].map((col, idx) => (
              <th
                key={col.label}
                onClick={() => col.key && onSort(col.key)}
                className={`text-left ${idx === 0 ? 'pl-5 pr-4' : 'px-4'} py-3 text-xs font-semibold text-slate-600 tracking-wider uppercase select-none ${col.key ? 'cursor-pointer' : 'cursor-default'} ${col.key && sortBy === col.key ? 'text-slate-800' : ''}`}
              >
                <div className="flex items-center gap-1">
                  {col.label}
                  {col.key && sortBy === col.key && (
                    <span className="opacity-60">{sortDir === 'desc' ? '↓' : '↑'}</span>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
          {drivers.map((d, i) => {
            const isOpen = expanded === d.rank
            const { cls: rankCls } = rankMeta(d.rank)
            const sc = scoreColor(d.score)

            return (
              <React.Fragment key={d.rank}>
                <tr
                  onClick={() => toggle(d.rank)}
                  className="cursor-pointer group transition-all duration-150 border-b border-slate-100 hover:bg-slate-50/50"
                  style={{
                    background: isOpen
                      ? 'linear-gradient(90deg, rgba(16,185,129,0.02) 0%, transparent 60%)'
                      : undefined,
                  }}
                >
                  {/* Rank badge */}
                  <td className="pl-5 pr-4 py-3.5 w-12">
                    <div
                      className={`w-6 h-6 rounded-full border flex items-center justify-center text-[10px] font-bold mono ${rankCls}`}
                    >
                      {d.rank}
                    </div>
                  </td>

                  {/* Driver name + Avatar + trend + expand chevron */}
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2.5">
                      {/* Compact Avatar with Initials */}
                      <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-semibold text-[10px] flex items-center justify-center shrink-0 shadow-sm">
                        {getInitials(d.name)}
                      </div>
                      <div>
                        <div className="text-[12px] font-semibold text-slate-800 transition-colors">
                          {d.name}
                        </div>
                        <div className={`text-[9px] mt-0.5 ${d.trend === 'up' ? 'text-emerald-600' : d.trend === 'down' ? 'text-rose-600' : 'text-slate-400'}`}>
                          {d.trend === 'up' ? '↑ Improving' : d.trend === 'down' ? '↓ Declining' : '→ Stable'}
                        </div>
                      </div>
                      <span
                        className="ml-1 text-slate-300 text-[9px] transition-transform duration-200"
                        style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', display: 'inline-block' }}
                      >
                        ▾
                      </span>
                    </div>
                  </td>

                  {/* Truck ID */}
                  <td className="px-4 py-3.5">
                    <span
                      className="mono text-[11px] font-semibold text-slate-600 py-0.5 px-2 rounded-lg border bg-slate-50 border-slate-200"
                    >
                      {d.truck}
                    </span>
                  </td>

                  {/* Harsh Braking Progress Bar */}
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="text-[13px] font-bold mono w-4" style={{ color: brakingColor(d.harshBraking) }}>
                        {d.harshBraking}
                      </span>
                      <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200/50">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(100, (d.harshBraking / 8) * 100)}%`,
                            background: brakingColor(d.harshBraking),
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Idle Time Progress Bar */}
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="text-[13px] font-bold mono w-8" style={{ color: idleColor(d.idleMin) }}>
                        {d.idleMin}m
                      </span>
                      <div className="w-24 bg-slate-100 h-2 rounded-full overflow-hidden border border-slate-200/50">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${Math.min(100, (d.idleMin / 40) * 100)}%`,
                            background: idleColor(d.idleMin),
                          }}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Score ring */}
                  <td className="px-4 py-3.5">
                    <div
                      className="inline-block rounded-full transition-all duration-200"
                      style={{ filter: isOpen ? `drop-shadow(0 2px 4px ${sc}30)` : 'none' }}
                    >
                      <ScoreRing score={d.score} size={40} />
                    </div>
                  </td>
                </tr>

                {/* Accordion expansion */}
                {isOpen && <ExpandedPanel driver={d} />}
              </React.Fragment>
            )
          })}
        </tbody>
      </table>
    </>
  )
}
