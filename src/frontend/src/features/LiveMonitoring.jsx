import React, { useState, useEffect, useRef } from 'react'
import { ComposedChart, Line, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import { VEHICLES, LIVE_ALERTS, STATUS_COLOR, STATUS_LABEL } from '../data/fleet'
import SFMap from '../components/SFMap'
import useFleetSSE from '../hooks/useFleetSSE'
import { useSettings } from '../context/SettingsContext'

// Semantic pastel badge classes (enterprise pill style)
const STATUS_BADGE = {
  active:   'badge-active',
  idling:   'badge-idling',
  alert:    'badge-alert',
  inactive: 'badge-inactive',
}

// Alert severity — pastel pill
const SEV_BADGE = {
  critical: 'badge-critical',
  warning:  'badge-warning',
  info:     'badge-info',
}

// Left-border accent color per severity (keeps visual hierarchy on white cards)
const SEV_ACCENT = {
  critical: '#dc2626',
  warning:  '#d97706',
  info:     '#2563eb',
}

export default function LiveMonitoring({ vehicles: propVehicles, setVehicles: propSetVehicles, onNavigate }) {
  const { roundDecimals, maxSpeedThreshold } = useSettings()
 
  // Format a numeric value: 1 decimal when roundDecimals is on
  const fmt = (val) => {
    if (val === undefined || val === null) return '—'
    const n = typeof val === 'string' ? parseFloat(val) : val
    return roundDecimals ? n.toFixed(1) : n
  }
  const [filter, setFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState('CAM-001')
 
  const [localVehicles, setLocalVehicles] = useState(VEHICLES)
  const vehicles = propVehicles || localVehicles
  const setVehicles = propSetVehicles || setLocalVehicles
  const [alerts, setAlerts] = useState(LIVE_ALERTS)

  // Chart data state
  const [chartData, setChartData] = useState(() => {
    const now = Date.now()
    return Array.from({ length: 60 }, (_, i) => {
      const base = 60 + Math.sin(i * 0.18) * 20
      return {
        t: new Date(now - (60 - i) * 2000).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }),
        spd: Math.max(0, Math.round(base + (Math.random() - 0.5) * 12)),
        rpm: Math.max(700, Math.round(base * 28 + 500 + (Math.random() - 0.5) * 300)),
      }
    })
  })

  // SSE connection hook
  const { telemetry, alerts: sseAlerts } = useFleetSSE(selected)

  // Update vehicle metrics & map position from SSE
  useEffect(() => {
    if (telemetry) {
      setVehicles(prev => prev.map(v => {
        if (v.id === telemetry.camion_id) {
          const oldLat = v.lat
          const oldLng = v.lng
          const newLat = telemetry.latitud
          const newLng = telemetry.longitud
          let heading = v.heading
          if (newLat !== oldLat || newLng !== oldLng) {
            const angle = Math.atan2(newLng - oldLng, newLat - oldLat) * 180 / Math.PI
            heading = (angle + 360) % 360
          }
          return {
            ...v,
            speed: telemetry.velocidad,
            rpm: telemetry.rpm,
            fuel: telemetry.combustible,
            lat: newLat,
            lng: newLng,
            heading: heading
          }
        }
        return v
      }))
 
      // Push telemetry point to live chart
      const t = telemetry.timestamp.includes('T') ? telemetry.timestamp.split('T')[1].split('.')[0] : telemetry.timestamp
      setChartData(prev => [
        ...prev.slice(1),
        { t, spd: telemetry.velocidad, rpm: telemetry.rpm }
      ])
    }
  }, [telemetry])

  // Poll fleet status in the background to update all vehicles reactively
  useEffect(() => {
    const fetchFleet = async () => {
      try {
        const res = await fetch('/api/v2/fleet')
        if (res.ok) {
          const data = await res.json()
          setVehicles(prev => prev.map(v => {
            const tel = data.find(d => d.camion_id === v.id)
            if (tel) {
              const oldLat = v.lat
              const oldLng = v.lng
              const newLat = tel.latitud
              const newLng = tel.longitud
              let heading = v.heading
              if (newLat !== oldLat || newLng !== oldLng) {
                const angle = Math.atan2(newLng - oldLng, newLat - oldLat) * 180 / Math.PI
                heading = (angle + 360) % 360
              }
              return {
                ...v,
                speed: tel.velocidad,
                rpm: tel.rpm,
                fuel: tel.combustible,
                lat: newLat,
                lng: newLng,
                heading: heading
              }
            }
            return v
          }))
        }
      } catch (err) {
        console.error('Error polling fleet status:', err)
      }
    }
 
    fetchFleet()
    const intervalId = setInterval(fetchFleet, 3000)
    return () => clearInterval(intervalId)
  }, [setVehicles])

  // Update alert log from SSE
  useEffect(() => {
    if (sseAlerts && sseAlerts.length > 0) {
      setAlerts(prev => {
        const formatted = sseAlerts.map((a, idx) => ({
          id: `sse-${idx}-${a.timestamp}`,
          vehicle: a.camion_id,
          type: a.alertas && a.alertas.length > 0 ? a.alertas.join(' & ') : 'Anomaly Detected',
          detail: a.datos_crudos ? `Speed: ${Number(a.datos_crudos.velocidad).toFixed(1)} km/h | Fuel: ${Number(a.datos_crudos.combustible).toFixed(1)}%` : 'OBD-II anomaly reported',
          speed: a.datos_crudos ? a.datos_crudos.velocidad : null,
          fuel: a.datos_crudos ? a.datos_crudos.combustible : null,
          incident_id: a.incident_id,
          time: a.timestamp.includes('T') ? a.timestamp.split('T')[1].split('.')[0] : a.timestamp.split(' ')[1] || a.timestamp,
          age: 'Just now',
          severity: a.alertas && a.alertas.some(ev => {
            const text = ev.toLowerCase();
            return text.includes('crítica') ||
                   text.includes('crítico') ||
                   text.includes('critico') ||
                   text.includes('frenazo') ||
                   text.includes('brusco') ||
                   text.includes('estrés') ||
                   text.includes('estres') ||
                   text.includes('brake') ||
                   text.includes('misfire');
          }) ? 'critical' : 'warning'
        }))
        const filteredPrev = prev.filter(p => !p.id.toString().startsWith('sse-'))
        return [...formatted, ...filteredPrev].slice(0, 30)
      })
    }
  }, [sseAlerts])

  const filtered = vehicles.filter(v => {
    const okFilter = filter === 'all' || v.status === filter
    const okSearch = !search || v.id.toLowerCase().includes(search.toLowerCase()) || v.driver.toLowerCase().includes(search.toLowerCase())
    return okFilter && okSearch
  })

  const counts = { active: 0, idling: 0, inactive: 0, alert: 0 }
  vehicles.forEach(v => counts[v.status]++)

  return (
    <div className="flex h-full overflow-hidden" style={{ background: 'var(--bg-base)' }}>

      {/* ══ COL 1: Vehicle List (23%) — white panel ══ */}
      <div className="w-[23%] shrink-0 flex flex-col overflow-hidden bg-white" style={{ borderRight: '1px solid #e2e8f0' }}>
        {/* Header */}
        <div className="py-[13px] px-3.5 border-b border-slate-200">
          <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase mb-2">Fleet Roster</div>

          {/* Search */}
          <div className="relative mb-2">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" className="absolute left-[9px] top-1/2 -translate-y-1/2 opacity-40">
              <circle cx="5" cy="5" r="3.5" stroke="#64748b" strokeWidth="1.2" />
              <line x1="7.5" y1="7.5" x2="11" y2="11" stroke="#64748b" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search ID or driver…"
              className="w-full py-1.5 pl-[27px] pr-2.5 rounded-lg text-slate-700 text-[11px] outline-none"
              style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}
            />
          </div>

          {/* Filters */}
          <div className="flex gap-[3px] flex-wrap">
            {['all', 'active', 'idling', 'inactive', 'alert'].map(f => {
              const isActive = filter === f
              const cnt = f === 'all' ? vehicles.length : counts[f]
              const activeStyles = {
                all:      { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' },
                active:   { bg: '#d1fae5', text: '#065f46', border: '#6ee7b7' },
                idling:   { bg: '#fef3c7', text: '#92400e', border: '#fcd34d' },
                inactive: { bg: '#f1f5f9', text: '#64748b', border: '#cbd5e1' },
                alert:    { bg: '#fee2e2', text: '#991b1b', border: '#fca5a5' },
              }
              const s = activeStyles[f]
              return (
                <button key={f} onClick={() => setFilter(f)}
                  className="py-0.5 px-2 rounded-full text-[9px] font-semibold tracking-wide border transition-all duration-100 cursor-pointer"
                  style={isActive
                    ? { background: s.bg, color: s.text, borderColor: s.border }
                    : { background: 'transparent', color: '#64748b', borderColor: '#e2e8f0' }
                  }>
                  {f === 'all' ? 'All' : f} {cnt}
                </button>
              )
            })}
          </div>
        </div>

        {/* Vehicle rows */}
        <div className="flex-1 overflow-y-auto py-1">
          {filtered.map(v => {
            const isSel = selected === v.id
            const color = STATUS_COLOR[v.status]
            return (
              <div
                key={v.id}
                onClick={() => setSelected(v.id)}
                className="py-2.5 px-3.5 border-l-2 cursor-pointer transition-all duration-100"
                style={{
                  borderLeftColor: isSel ? color : 'transparent',
                  background: isSel ? '#f8fafc' : 'transparent',
                }}
              >
                {/* Row top */}
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${v.status === 'inactive' ? 'opacity-40' : 'opacity-100'}`}
                      style={{ background: color }}
                    />
                    <span className="text-[12px] font-bold text-slate-800 mono tracking-[0.02em]">{v.id}</span>
                  </div>
                  {/* Pastel pill badge — replaces neon border badge */}
                  <span className={STATUS_BADGE[v.status] ?? 'badge-inactive'}>
                    {STATUS_LABEL[v.status]}
                  </span>
                </div>

                {/* Driver */}
                <div className="text-[10px] text-slate-500 mb-1.5 pl-3">{v.driver}</div>

                {/* Speed / RPM / Fuel chips */}
                <div className="flex gap-[4px] pl-3">
                  {[
                    { val: v.speed, unit: 'km/h', warn: v.speed > maxSpeedThreshold, warnColor: '#dc2626' },
                    { val: v.rpm,   unit: 'RPM',  warn: false },
                    { val: v.fuel,  unit: '%',    warn: v.fuel < 30, warnColor: '#d97706' },
                  ].map(({ val, unit, warn, warnColor }) => (
                    <div key={unit}
                      className="py-0.5 px-1.5 rounded-lg text-[10px] mono"
                      style={{
                        background: warn ? (unit === 'km/h' ? '#fee2e2' : '#fef3c7') : '#f1f5f9',
                        color: warn ? warnColor : '#64748b',
                        border: `1px solid ${warn ? (unit === 'km/h' ? '#fca5a5' : '#fcd34d') : '#e2e8f0'}`,
                      }}
                    >
                      {fmt(val)}<span className="text-[7.5px] ml-[1px] opacity-70">{unit}</span>
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>

        {/* Footer count */}
        <div className="py-2 px-3.5 border-t border-slate-200 text-[9px] text-slate-500 mono">
          {filtered.length} / {vehicles.length} vehicles
        </div>
      </div>

      {/* ══ COL 2: Map + Chart ══ */}
      <div className="flex-1 flex flex-col p-4 gap-4 overflow-hidden min-w-0" style={{ background: '#f1f5f9' }}>
        {/* View title bar */}
        <div className="flex items-center justify-between shrink-0">
          <div>
            <div className="text-[14px] font-bold tracking-tight text-heading">Live Monitoring HUD</div>
            <div className="text-[10px] text-data mt-[2px]">
              {vehicles.filter(v => v.status !== 'inactive').length} active units · real-time GPS telemetry
            </div>
          </div>
          <div className="flex gap-1.5">
            {/* LIVE SSE pill */}
            <div className="py-1 px-2.5 rounded-full text-[10px] mono flex items-center gap-1.5 font-semibold"
              style={{ background: '#d1fae5', color: '#065f46', border: '1px solid #6ee7b7' }}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse-dot" />
              LIVE SSE
            </div>
            <div className="py-1 px-2.5 rounded-full text-[10px] text-slate-500 mono"
              style={{ background: '#f1f5f9', border: '1px solid #e2e8f0' }}>
              Stream connection
            </div>
          </div>
        </div>

        {/* Map */}
        <SFMap vehicles={vehicles} selected={selected} onSelect={setSelected} />

        {/* Live chart panel — white card */}
        <div className="shrink-0 h-[152px] bg-white rounded-xl py-3 px-4" style={{ border: '1px solid #e2e8f0', boxShadow: 'var(--shadow-sm)' }}>
          <div className="flex items-center justify-between mb-1.5">
            <div className="text-[10px] font-semibold tracking-wide text-slate-700">
              {selected} — SPEED vs RPM · SSE EVENT LOG
            </div>
            <div className="flex gap-3">
              {[
                { color: '#059669', label: 'Speed (km/h)' },
                { color: '#d97706', label: 'RPM ÷ 40' },
              ].map(l => (
                <span key={l.label} className="flex items-center gap-1.25 text-[9px] text-slate-500">
                  <span className="w-3.5 h-[1.5px] inline-block rounded-[1px]" style={{ background: l.color }} />
                  {l.label}
                </span>
              ))}
            </div>
          </div>
          <ResponsiveContainer width="100%" height={110}>
            <ComposedChart data={chartData} margin={{ top: 2, right: 6, left: -28, bottom: 0 }}>
              <defs>
                <linearGradient id="speedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.06} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
              <XAxis dataKey="t" tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'var(--font-mono)' }} tickLine={false} axisLine={false} interval={12} />
              <YAxis tick={{ fill: '#64748b', fontSize: 10, fontFamily: 'var(--font-mono)' }} tickLine={false} axisLine={false} domain={[0, 130]} />
              <Tooltip
                contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 10, fontFamily: 'var(--font-mono)', color: '#0f172a', padding: '6px 10px', boxShadow: '0 4px 6px rgba(15,23,42,0.08)' }}
                labelStyle={{ color: '#64748b', marginBottom: 3 }}
                cursor={{ stroke: '#e2e8f0', strokeWidth: 1, strokeDasharray: '3 3' }}
              />
              <Area type="monotone" dataKey="spd" stroke="none" fill="url(#speedGrad)" isAnimationActive={false} />
              <Line type="monotone" dataKey="spd"
                stroke="#059669" strokeWidth={2} dot={false} isAnimationActive={false} name="Speed" />
              <Line type="monotone" dataKey="rpm"
                stroke="#d97706" strokeWidth={1.8} dot={false} isAnimationActive={false} name="RPM ÷40"
                data={chartData.map(d => ({ ...d, rpm: Math.round(d.rpm / 40) }))}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* ══ COL 3: Alerts Feed (23%) — white panel ══ */}
      <div className="w-[23%] shrink-0 flex flex-col overflow-hidden bg-white" style={{ borderLeft: '1px solid #e2e8f0' }}>
        {/* Header */}
        <div className="py-[13px] px-3.5 border-b border-slate-200">
          <div className="flex items-center justify-between mb-[2px]">
            <div className="text-[10px] font-semibold tracking-wider uppercase text-slate-500">Alert Feed</div>
            {/* Critical count pill */}
            <span className="badge-critical">
              {alerts.filter(a => a.severity === 'critical').length} CRIT
            </span>
          </div>
          <div className="text-[10px] text-slate-500 mt-1">
            {alerts.length} events — last 2 hours
          </div>

          {/* Summary bar */}
          <div className="flex gap-2 mt-2.5">
            {[
              { label: 'Critical', n: alerts.filter(a => a.severity === 'critical').length, color: '#dc2626' },
              { label: 'Warning',  n: alerts.filter(a => a.severity === 'warning').length,  color: '#d97706' },
              { label: 'Info',     n: alerts.filter(a => a.severity === 'info').length,     color: '#2563eb' },
            ].map(s => (
              <div key={s.label} className="flex-1 text-center">
                <div className="text-[17px] font-extrabold mono leading-none" style={{ color: s.color }}>{s.n}</div>
                <div className="text-[8.5px] text-slate-500 mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Alert list */}
        <div className="flex-1 overflow-y-auto py-2 px-2.5 flex flex-col gap-1.5">
          {alerts.map(a => {
            const accent = SEV_ACCENT[a.severity] ?? '#2563eb'
            const hasIncident = !!a.incident_id
            return (
              <div key={a.id}
                onClick={() => {
                  if (hasIncident && onNavigate) {
                    onNavigate('forensic', a.incident_id)
                  }
                }}
                className={`py-2 px-2.5 rounded-xl bg-white border border-slate-200 transition-all duration-150 ${
                  hasIncident ? 'cursor-pointer hover:border-slate-300 hover:shadow-md' : 'cursor-default'
                }`}
                style={{
                  borderLeftColor: accent,
                  borderLeftWidth: '3px',
                  boxShadow: 'var(--shadow-xs)',
                }}
              >
                {/* Top row */}
                <div className="flex items-start justify-between gap-1.5 mb-1">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[9px] font-bold mono tracking-wider text-slate-700">{a.vehicle}</span>
                    <span className={SEV_BADGE[a.severity] ?? 'badge-info'}>{a.severity}</span>
                  </div>
                  <span className="text-[9px] text-slate-500 whitespace-nowrap shrink-0">{a.age}</span>
                </div>

                {/* Title */}
                <div className="text-[11px] font-semibold text-slate-800 mb-[3px] leading-tight">{a.type}</div>

                {/* Detail */}
                {a.speed !== undefined && a.speed !== null && a.fuel !== undefined && a.fuel !== null ? (
                  <div className="mt-2 grid grid-cols-2 gap-2 bg-slate-50 p-2 rounded-lg border border-slate-100 text-xs text-slate-600 font-mono">
                    <div className="flex flex-col">
                      <span className="text-[8px] uppercase tracking-wider text-slate-400 font-sans font-semibold">Speed</span>
                      <span className="font-bold text-slate-700">{Number(a.speed).toFixed(1)} km/h</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[8px] uppercase tracking-wider text-slate-400 font-sans font-semibold">Fuel</span>
                      <span className="font-bold text-slate-700">{Number(a.fuel).toFixed(1)}%</span>
                    </div>
                  </div>
                ) : (
                  <div className="text-[9.5px] text-slate-500 leading-relaxed mb-1.5">{a.detail}</div>
                )}

                {hasIncident && (
                  <div className="mt-1 flex items-center justify-end">
                    <span className="text-[8.5px] font-bold text-blue-600 hover:text-blue-800 transition-all flex items-center gap-0.5">
                      View Forensic Audit →
                    </span>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
