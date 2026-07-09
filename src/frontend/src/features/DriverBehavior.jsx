import React, { useState } from 'react'
import FleetGauge from '../components/ui/FleetGauge'
import DriverLeaderboardTable from '../components/ui/DriverLeaderboardTable'

const DRIVERS = [
  { rank: 1, name: 'Yuki Tanaka', truck: 'CAM-007', harshBraking: 0, idleMin: 4, score: 97, trend: 'up' },
  { rank: 2, name: 'Diego Morales', truck: 'CAM-001', harshBraking: 1, idleMin: 11, score: 91, trend: 'stable' },
  { rank: 3, name: 'Carlos Reyes', truck: 'CAM-010', harshBraking: 1, idleMin: 6, score: 89, trend: 'up' },
  { rank: 4, name: 'Amara Diallo', truck: 'CAM-006', harshBraking: 2, idleMin: 8, score: 87, trend: 'up' },
  { rank: 5, name: 'Nadia Volkov', truck: 'CAM-009', harshBraking: 2, idleMin: 10, score: 85, trend: 'stable' },
  { rank: 6, name: 'Sven Lindqvist', truck: 'CAM-004', harshBraking: 1, idleMin: 22, score: 81, trend: 'down' },
  { rank: 7, name: 'Priya Nair', truck: 'CAM-003', harshBraking: 3, idleMin: 14, score: 76, trend: 'stable' },
  { rank: 8, name: 'Felix Abebe', truck: 'CAM-008', harshBraking: 2, idleMin: 38, score: 68, trend: 'down' },
  { rank: 9, name: 'Tomás Okafor', truck: 'CAM-002', harshBraking: 5, idleMin: 23, score: 61, trend: 'down' },
  { rank: 10, name: 'Marcus Chen', truck: 'CAM-005', harshBraking: 8, idleMin: 17, score: 44, trend: 'down' },
]

const FLEET_AVG = Math.round(DRIVERS.reduce((sum, d) => sum + d.score, 0) / DRIVERS.length)

export default function DriverBehavior() {
  const [sortBy, setSortBy] = useState('score')
  const [sortDir, setSortDir] = useState('desc')
  const [selected, setSelected] = useState(null)

  const sorted = [...DRIVERS].sort((a, b) => {
    const av = a[sortBy], bv = b[sortBy]
    return sortDir === 'desc' ? bv - av : av - bv
  })

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    } else {
      setSortBy(col)
      setSortDir('desc')
    }
  }

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: 'var(--bg-base)' }}>
      {/* Header */}
      <div className="py-3.5 px-5 border-b flex items-center justify-between shrink-0 bg-white" style={{ borderColor: '#e2e8f0', boxShadow: 'var(--shadow-xs)' }}>
        <div>
          <div className="text-[13px] font-bold tracking-[0.04em] text-heading">Driver Behavior &amp; Safety Scoring</div>
          <div className="text-[10px] text-data mt-0.5">MongoDB behavioral documents — analytics leaderboard</div>
        </div>
        <div className="mono text-[9px] text-slate-400 flex items-center gap-1.5">
          <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse-dot" />
          LIVE · Last 30 days
        </div>
      </div>

      <div className="flex-1 overflow-auto py-5 px-6 flex flex-col gap-5" style={{ background: '#f8fafc' }}>

        {/* Fleet KPI Row */}
        <div className="grid grid-cols-[200px_repeat(4,_1fr)] gap-3 items-stretch">
          {/* Gauge */}
          <div className="card-elevated rounded-xl p-4 flex flex-col items-center justify-center gap-1" style={{ background: '#ffffff', border: '1px solid #e2e8f0' }}>
            <FleetGauge score={FLEET_AVG} />
            <div className="text-[9px] text-slate-400 text-center tracking-[0.06em]">
              8 DRIVERS · LAST 30 DAYS
            </div>
          </div>

          {/* KPI cards */}
          {[
            { label: 'Total Harsh Braking Events', value: DRIVERS.reduce((s, d) => s + d.harshBraking, 0).toString(), unit: 'events', color: '#dc2626', trend: '-14% vs mes anterior', trendColor: 'bg-emerald-50 text-emerald-800 font-medium rounded px-1.5 py-0.5 text-xs', bg: 'bg-white' },
            { label: 'Total Excess Idle Time', value: DRIVERS.reduce((s, d) => s + d.idleMin, 0).toString(), unit: 'minutes', color: '#d97706', trend: '+8% vs last week', trendColor: 'bg-rose-50 text-rose-800 font-medium rounded px-1.5 py-0.5 text-xs', bg: 'bg-white' },
            { label: 'Top Performer Score', value: '97', unit: 'Yuki Tanaka', color: '#059669', trend: 'Excellent', trendColor: 'bg-emerald-50 text-emerald-800 font-medium rounded px-1.5 py-0.5 text-xs', bg: 'bg-white' },
            { label: 'Drivers Below Threshold', value: DRIVERS.filter(d => d.score < 65).length.toString(), unit: 'need review', color: '#dc2626', trend: '+1 vs yesterday', trendColor: 'bg-rose-50 text-rose-800 font-medium rounded px-1.5 py-0.5 text-xs', bg: 'bg-gradient-to-br from-white to-rose-50/30' },
          ].map(kpi => (
            <div
              key={kpi.label}
              className={`card-elevated rounded-xl py-5 px-4 flex flex-col justify-between cursor-default ${kpi.bg}`}
              style={{ border: '1px solid #e2e8f0' }}
            >
              <div className="text-[9px] font-medium tracking-[0.08em] text-slate-400 uppercase leading-relaxed">{kpi.label}</div>
              <div>
                <div className="flex items-baseline gap-2 mt-2">
                  <span
                    className="text-[28px] font-extrabold mono leading-none"
                    style={{ color: kpi.color }}
                  >
                    {kpi.value}
                  </span>
                  <span className={kpi.trendColor}>
                    {kpi.trend}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 mt-1">{kpi.unit}</div>
              </div>
            </div>
          ))}
        </div>

        {/* Leaderboard Table */}
        <div
          className="card-elevated rounded-xl overflow-y-auto max-h-[calc(100vh-320px)]"
          style={{ border: '1px solid #e2e8f0', background: '#ffffff' }}
        >
          <div className="py-3 px-5 border-b flex items-center justify-between" style={{ borderColor: '#e2e8f0' }}>
            <div className="text-[11px] font-semibold tracking-[0.07em] text-heading">DRIVER SAFETY LEADERBOARD</div>
            <div className="text-[9px] text-slate-400">⇕ Click headers to sort · ▾ Click row to expand</div>
          </div>
          <DriverLeaderboardTable
            drivers={sorted}
            sortBy={sortBy}
            sortDir={sortDir}
            onSort={handleSort}
            selectedDriver={selected}
            onSelectDriver={setSelected}
          />
        </div>

        {/* Score legend */}
        <div className="flex gap-3">
          {[
            { range: '80–100', label: 'Excellent', color: 'var(--status-green)' },
            { range: '60–79', label: 'Acceptable', color: 'var(--status-amber)' },
            { range: '0–59', label: 'At Risk — Review Required', color: 'var(--status-red)' },
          ].map(s => (
            <div key={s.range} className="flex items-center gap-1.5 text-[9px] text-[var(--text-muted)]">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ background: s.color }} />
              <span className="mono font-semibold" style={{ color: s.color }}>{s.range}</span>
              <span>{s.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
