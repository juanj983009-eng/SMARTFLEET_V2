import React, { useState, useMemo } from 'react'
import EngineOverlayChart from '../components/charts/EngineOverlayChart'
import FuelDegradationChart from '../components/charts/FuelDegradationChart'
import { useSettings } from '../context/SettingsContext'

const VEHICLES = ['CAM-001', 'CAM-002', 'CAM-003', 'CAM-004', 'CAM-005', 'CAM-006', 'CAM-007', 'CAM-008', 'CAM-009', 'CAM-010']

/* ─── DTC Dataset ─────────────────────────────────────────────────────────── */
const DTC_CODES = [
  { code: 'P0301', system: 'Engine',     category: 'critical',  description: 'Cylinder 1 Misfire Detected',                           timestamp: '2026-07-08 09:14:22', count: 3, ecu: 'ECM-01' },
  { code: 'P0420', system: 'Emissions',  category: 'warning',   description: 'Catalyst System Efficiency Below Threshold',             timestamp: '2026-07-08 07:31:05', count: 1, ecu: 'ECM-02' },
  { code: 'P0171', system: 'Fuel',       category: 'warning',   description: 'System Too Lean (Bank 1)',                               timestamp: '2026-07-07 23:12:44', count: 2, ecu: 'ECM-01' },
  { code: 'C0035', system: 'ABS',        category: 'critical',  description: 'Right Front Wheel Speed Sensor Circuit Fault',           timestamp: '2026-07-07 18:55:10', count: 1, ecu: 'ABS-01' },
  { code: 'U0100', system: 'Network',    category: 'info',      description: 'Lost Communication with ECM/PCM',                        timestamp: '2026-07-07 11:02:33', count: 4, ecu: 'NET-01' },
  { code: 'B0085', system: 'Body',       category: 'warning',   description: 'Driver Side Airbag Squib Circuit Resistance High',       timestamp: '2026-07-06 20:49:17', count: 1, ecu: 'BCM-01' },
  { code: 'P0128', system: 'Cooling',    category: 'info',      description: 'Coolant Temperature Below Thermostat Regulating Temp',   timestamp: '2026-07-06 14:22:08', count: 2, ecu: 'ECM-01' },
  { code: 'G1041', system: 'Inertial',   category: 'inertial',  description: 'Harsh Braking Event — Deceleration spike −0.42g',        timestamp: '2026-07-08 08:31:05', count: 1, ecu: 'IMU-01' },
  { code: 'G1042', system: 'Inertial',   category: 'inertial',  description: 'Harsh Acceleration Event — spike +0.38g at Geary Blvd',  timestamp: '2026-07-07 22:12:44', count: 2, ecu: 'IMU-01' },
  { code: 'G1050', system: 'Inertial',   category: 'inertial',  description: 'Cornering Lateral Force Exceeded — 0.31g at Van Ness',   timestamp: '2026-07-07 17:08:12', count: 1, ecu: 'IMU-01' },
]

/* ─── Color tokens per category ─────────────────────────────────────────── */
const CAT_META = {
  critical: {
    color:   '#ef4444',
    bg:      'rgba(239,68,68,0.07)',
    border:  'rgba(239,68,68,0.22)',
    glow:    '0 0 8px rgba(239,68,68,0.25)',
    label:   'CRITICAL',
  },
  warning: {
    color:   '#f59e0b',
    bg:      'rgba(245,158,11,0.07)',
    border:  'rgba(245,158,11,0.22)',
    glow:    '0 0 8px rgba(245,158,11,0.2)',
    label:   'WARN',
  },
  info: {
    color:   '#3b82f6',
    bg:      'rgba(59,130,246,0.06)',
    border:  'rgba(59,130,246,0.2)',
    glow:    '0 0 6px rgba(59,130,246,0.18)',
    label:   'INFO',
  },
  inertial: {
    color:   '#8b5cf6',
    bg:      'rgba(139,92,246,0.06)',
    border:  'rgba(139,92,246,0.2)',
    glow:    '0 0 6px rgba(139,92,246,0.2)',
    label:   'G-FORCE',
  },
}

/* ─── Tab definitions ────────────────────────────────────────────────────── */
const TABS = [
  { id: 'all',      label: 'All Errors',       filter: () => true },
  { id: 'critical', label: 'Critical (DTC)',    filter: d => d.category === 'critical' },
  { id: 'warning',  label: 'Warnings',          filter: d => d.category === 'warning' },
  { id: 'inertial', label: 'Inertial Events',   filter: d => d.category === 'inertial' },
]

/* ─── Chart data generators (unchanged logic) ────────────────────────────── */
function generateRPMCoolantData(hours) {
  const points = []
  const count = hours <= 24 ? 48 : 96
  for (let i = 0; i < count; i++) {
    const t = new Date(Date.now() - (count - i) * (hours * 3600000 / count))
    const label = t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const dayPct = (i / count)
    const base = 1200 + Math.sin(dayPct * Math.PI * 6) * 800 + (Math.random() - 0.5) * 200
    const coolant = 82 + Math.sin(dayPct * Math.PI * 4) * 15 + (Math.random() - 0.5) * 5
    points.push({ t: label, rpm: Math.max(700, Math.round(base)), temperatura: Math.round(coolant * 10) / 10 })
  }
  return points
}

function generateFuelData(hours) {
  const points = []
  const count = hours <= 24 ? 48 : 96
  let fuel = 94
  for (let i = 0; i < count; i++) {
    const t = new Date(Date.now() - (count - i) * (hours * 3600000 / count))
    const label = t.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    const drainRate = i === Math.floor(count * 0.35) ? 8 : (Math.random() < 0.03 ? 4 : 0.4)
    fuel = Math.max(0, fuel - drainRate + (Math.random() * 0.1))
    points.push({ t: label, combustible: Math.round(fuel * 10) / 10 })
  }
  return points
}

/* ─── Reusable chart panel wrapper ──────────────────────────────────────── */
function ChartPanel({ title, subtitle, children }) {
  return (
    <div
      className="card-elevated rounded-xl p-5 flex flex-col transition-all duration-200"
      style={{
        background: '#ffffff',
        border: '1px solid #e2e8f0',
      }}
    >
      <div className="mb-3">
        <div className="text-[11px] font-semibold tracking-[0.05em] text-heading">{title}</div>
        <div className="text-[10px] text-data mt-0.5">{subtitle}</div>
      </div>
      {children}
    </div>
  )
}

/* ─── Terminal DTC Row ────────────────────────────────────────────────────── */
function DtcRow({ dtc, idx }) {
  const meta = CAT_META[dtc.category]

  return (
    <tr
      className="border-b group transition-all duration-100 hover:brightness-110"
      style={{
        borderColor: 'rgba(39,39,42,0.5)',
        background: idx % 2 === 0 ? 'transparent' : 'rgba(24,24,27,0.4)',
      }}
    >
      {/* Code — monospace terminal style */}
      <td className="px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className="mono text-[11px] font-bold tracking-[0.04em] py-[2px] px-2 rounded-[4px] border"
            style={{
              color:        meta.color,
              background:   meta.bg,
              borderColor:  meta.border,
              boxShadow:    meta.glow,
              fontFamily:   'var(--font-mono)',
              letterSpacing: '0.06em',
            }}
          >
            {dtc.code}
          </span>
        </div>
      </td>

      {/* ECU source */}
      <td className="px-3 py-2.5">
        <span
          className="mono text-[9px] text-[var(--text-faint)] py-0.5 px-1.5 rounded-[3px] border tracking-wider"
          style={{ borderColor: 'rgba(39,39,42,0.8)', background: 'var(--bg-elevated)' }}
        >
          {dtc.ecu}
        </span>
      </td>

      {/* System */}
      <td className="px-3 py-2.5 text-[10px] text-[var(--text-secondary)] mono">{dtc.system}</td>

      {/* Description */}
      <td className="px-3 py-2.5">
        <span className="text-[11px] text-[var(--text-primary)]">{dtc.description}</span>
      </td>

      {/* Severity badge */}
      <td className="px-3 py-2.5">
        <span
          className="py-[2px] px-2 rounded-[3px] border text-[8.5px] font-bold uppercase tracking-[0.1em] mono"
          style={{
            background:  meta.bg,
            borderColor: meta.border,
            color:       meta.color,
            boxShadow:   meta.glow,
          }}
        >
          {meta.label}
        </span>
      </td>

      {/* Timestamp */}
      <td className="px-3 py-2.5 text-[9px] text-[var(--text-muted)] mono whitespace-nowrap">{dtc.timestamp}</td>

      {/* Occurrence count */}
      <td className="px-3 py-2.5">
        <span
          className="py-0.5 px-2 rounded-[3px] border text-[10px] mono text-[var(--text-secondary)]"
          style={{ background: 'var(--bg-elevated)', borderColor: 'rgba(52,52,58,0.5)' }}
        >
          ×{dtc.count}
        </span>
      </td>
    </tr>
  )
}

/* ─── Main Telemetry view ────────────────────────────────────────────────── */
export default function Telemetry() {
  const { roundDecimals } = useSettings()
  const fmt = (val, decimals = 1) => {
    if (val === undefined || val === null) return '—'
    const n = typeof val === 'string' ? parseFloat(val) : val
    return roundDecimals ? n.toFixed(decimals) : n
  }

  const [vehicle, setVehicle] = useState('CAM-001')
  const [range,   setRange]   = useState('24h')
  const [tab,     setTab]     = useState('all')

  const hours = range === '1h' ? 1 : range === '6h' ? 6 : range === '24h' ? 24 : 72

  const rpmCoolantData = useMemo(() => generateRPMCoolantData(hours), [vehicle, range])
  const fuelData       = useMemo(() => generateFuelData(hours),       [vehicle, range])

  const fuelTheftIdx  = Math.floor(rpmCoolantData.length * 0.35)
  const fuelTheftTime = fuelData[fuelTheftIdx]?.t ?? '—'

  const activeTab     = TABS.find(t => t.id === tab)
  const filteredDTC   = DTC_CODES.filter(activeTab.filter)

  const critCount     = DTC_CODES.filter(d => d.category === 'critical').length
  const warnCount     = DTC_CODES.filter(d => d.category === 'warning').length
  const inertCount    = DTC_CODES.filter(d => d.category === 'inertial').length

  return (
    <div className="flex flex-col h-full overflow-hidden" style={{ background: '#f8fafc' }}>

      {/* ── Top bar ── */}
      <div
        className="py-3.5 px-5 border-b flex items-center justify-between shrink-0"
        style={{
          background: '#ffffff',
          borderColor: '#e2e8f0',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
        }}
      >
        <div>
          <div className="text-[13px] font-bold tracking-[0.04em] text-slate-800">Advanced Telemetry &amp; Asset Diagnostics</div>
          <div className="text-[10px] text-slate-500 mt-0.5">Cassandra time-series analytics — historical sensor data</div>
        </div>
        <div className="flex gap-2 items-center">
          <select
            value={vehicle}
            onChange={e => setVehicle(e.target.value)}
            className="py-1.5 px-2.5 rounded-lg border text-slate-700 text-[11px] mono outline-none cursor-pointer"
            style={{ background: '#f8fafc', borderColor: '#e2e8f0' }}
          >
            {VEHICLES.map(v => <option key={v} value={v}>{v}</option>)}
          </select>
          <div className="flex gap-0.5">
            {['1h', '6h', '24h', '72h'].map(r => (
              <button
                key={r}
                onClick={() => setRange(r)}
                className="py-1 px-2.5 rounded-lg border text-[10px] cursor-pointer mono transition-all"
                style={range === r
                  ? { fontWeight: 700, borderColor: '#6ee7b7', background: '#d1fae5', color: '#065f46' }
                  : { fontWeight: 400, borderColor: '#e2e8f0', background: '#f8fafc', color: '#64748b' }
                }
              >
                {r}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Scrollable content ── */}
      <div className="flex-1 overflow-auto py-5 px-6 flex flex-col gap-5" style={{ background: '#f8fafc' }}>

        {/* Chart A: RPM + Coolant */}
        <ChartPanel
          title="ENGINE RPM — COOLANT TEMPERATURE OVERLAY"
          subtitle={`${vehicle} · Last ${range} · Dual-axis time series`}
        >
          <div className="flex gap-4 mb-2">
            {[
              { label: 'Avg RPM',      value: fmt(1840, 0),          color: '#d97706', bg: 'bg-amber-50/40' },
              { label: 'Peak RPM',     value: fmt(3200, 0),          color: '#dc2626', bg: 'bg-amber-50/40' },
              { label: 'Avg Coolant',  value: fmt(88.4)  + '°C',     color: '#2563eb', bg: 'bg-blue-50/40' },
              { label: 'Peak Coolant', value: fmt(102.1) + '°C',     color: '#dc2626', bg: 'bg-blue-50/40' },
            ].map(m => (
              <div
                key={m.label}
                className={`py-1.5 px-2.5 rounded-lg border min-w-[80px] shadow-sm transition-all duration-200 hover:shadow-md ${m.bg}`}
                style={{
                  borderColor: '#e2e8f0',
                }}
              >
                <div className="text-[14px] font-bold mono leading-none" style={{ color: m.color }}>{m.value}</div>
                <div className="text-[9px] text-slate-500 mt-0.5">{m.label}</div>
              </div>
            ))}
          </div>
          <EngineOverlayChart data={rpmCoolantData} />
          <div className="flex gap-3.5 mt-1.5">
            {[
              { color: 'var(--status-amber)', label: 'Engine RPM' },
              { color: 'var(--status-blue)',  label: 'Coolant Temperature (°C)' },
            ].map(l => (
              <span key={l.label} className="flex items-center gap-1.25 text-[9px] text-[var(--text-muted)]">
                <span className="w-3.5 h-0.5 inline-block rounded-[1px]" style={{ background: l.color }} />
                {l.label}
              </span>
            ))}
          </div>
        </ChartPanel>

        {/* Chart B: Fuel */}
        <ChartPanel
          title="FUEL LEVEL DEGRADATION — THEFT AUDIT"
          subtitle={`${vehicle} · Anomalous drop detected at ${fuelTheftTime} — potential fuel theft event`}
        >
          <div className="flex gap-2 items-center mb-2">
            <div
              className="py-1 px-3 rounded-lg border text-xs font-semibold mono"
              style={{
                background:  'rgba(239,68,68,0.08)',
                borderColor: 'rgba(239,68,68,0.3)',
                color:       'var(--status-red)',
                boxShadow:   '0 0 8px rgba(239,68,68,0.15)',
              }}
            >
              ⚠ ANOMALY DETECTED — {fuelTheftTime}
            </div>
            <div className="text-[9px] text-[var(--text-muted)]">−8.2% drop in &lt;3 min · Engine OFF during event</div>
          </div>
          <FuelDegradationChart data={fuelData} />
        </ChartPanel>

        {/* Chart C: OBD-II Fault Log with Tabs */}
        <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-4 flex flex-col transition-all duration-200">
          <div className="mb-3">
            <div className="text-[11px] font-semibold tracking-[0.05em] text-heading">DIAGNOSTIC TROUBLE CODES — OBD-II FAULT LOG</div>
            <div className="text-[10px] text-data mt-0.5">{vehicle} · {DTC_CODES.length} codes logged · Last cleared 2026-07-06</div>
          </div>

          {/* Tab bar */}
          <div
            className="flex gap-0.5 mb-3 p-0.5 rounded-[6px] w-fit"
            style={{ background: '#f1f5f9', border: '1px solid #e2e8f0' }}
          >
            {TABS.map(t => {
              const count = t.id === 'all' ? DTC_CODES.length : t.id === 'critical' ? critCount : t.id === 'warning' ? warnCount : inertCount
              const isActive = tab === t.id
              const accentColor =
                t.id === 'critical' ? 'var(--status-red)' :
                t.id === 'warning'  ? 'var(--status-amber)' :
                t.id === 'inertial' ? '#8b5cf6' :
                'var(--text-secondary)'

              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className="flex items-center gap-1.5 py-1.5 px-3 rounded-[5px] text-[10px] font-medium transition-all duration-150 cursor-pointer"
                  style={{
                    background:  isActive ? '#ffffff' : 'transparent',
                    color:       isActive ? (t.id === 'all' ? '#0f172a' : accentColor) : '#64748b',
                    boxShadow:   isActive ? '0 1px 3px rgba(15,23,42,0.08)' : 'none',
                    fontFamily:  t.id !== 'all' ? 'var(--font-mono)' : 'inherit',
                  }}
                >
                  {t.label}
                  <span
                    className="rounded-[3px] px-1 text-[8px] font-bold mono"
                    style={{
                      background: isActive ? `${accentColor}18` : '#e2e8f0',
                      color:      isActive ? accentColor : '#64748b',
                    }}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Terminal table */}
          <div
            className="rounded-[5px] overflow-hidden border"
            style={{
              borderColor: '#e2e8f0',
              background: '#0c0c0e',
              boxShadow: 'inset 0 1px 2px rgba(0,0,0,0.15)',
            }}
          >
            {/* Terminal title bar */}
            <div
              className="flex items-center gap-1.5 px-3 py-1.5 border-b"
              style={{ borderColor: '#27272a', background: '#121216' }}
            >
              <span className="w-2 h-2 rounded-full bg-[#ef4444] opacity-70" />
              <span className="w-2 h-2 rounded-full bg-[#f59e0b] opacity-70" />
              <span className="w-2 h-2 rounded-full bg-[#10b981] opacity-70" />
              <span className="ml-2 text-[8.5px] mono text-slate-500 tracking-[0.1em]">
                OBD-II DTC CONSOLE — {vehicle} — {filteredDTC.length} FAULT{filteredDTC.length !== 1 ? 'S' : ''} ACTIVE
              </span>
            </div>

            <table className="w-full border-collapse">
              <thead>
                <tr className="border-b border-zinc-800/80 bg-zinc-900/30">
                  {['Code', 'ECU', 'System', 'Description', 'Severity', 'Timestamp', 'Count'].map(h => (
                    <th
                      key={h}
                      className="text-left px-3 py-2 text-[8.5px] font-semibold tracking-[0.1em] uppercase mono"
                      style={{ color: '#71717a' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filteredDTC.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-3 py-6 text-center text-[10px] mono text-[#52525b]">
                      — no faults in this category —
                    </td>
                  </tr>
                ) : (
                  filteredDTC.map((dtc, i) => <DtcRow key={dtc.code} dtc={dtc} idx={i} />)
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
