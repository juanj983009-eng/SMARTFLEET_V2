import React, { useState, useMemo, useEffect } from 'react'
import {
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ReferenceLine,
} from 'recharts'
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet'
import L from 'leaflet'
import { VEHICLES as FLEET_VEHICLES } from '../data/fleet'

const INCIDENTS = [
  {
    id: 'INC-2847', vehicle: 'CAM-005', driver: 'Marcus Chen',
    type: 'Overspeed Event', severity: 'critical',
    timestamp: '2026-07-08 09:14:22', lat: 37.790, lng: -122.422,
    address: 'Lombard St & Fillmore St, SF',
    detail: 'Vehicle exceeded zone limit by 19 km/h for 34 seconds',
    peakValue: '89', unit: 'km/h',
  },
  {
    id: 'INC-2846', vehicle: 'CAM-002', driver: 'Tomás Okafor',
    type: 'Harsh Braking Event', severity: 'critical',
    timestamp: '2026-07-08 07:31:05', lat: 37.768, lng: -122.418,
    address: 'Market St & 4th St, SF',
    detail: 'Deceleration spike of −0.42g detected — possible collision avoidance',
    peakValue: '−0.42', unit: 'g-force',
  },
  {
    id: 'INC-2845', vehicle: 'CAM-003', driver: 'Priya Nair',
    type: 'Harsh Acceleration', severity: 'warning',
    timestamp: '2026-07-07 23:12:44', lat: 37.783, lng: -122.446,
    address: 'Geary Blvd & Masonic Ave, SF',
    detail: 'Acceleration spike of +0.38g after traffic signal departure',
    peakValue: '+0.38', unit: 'g-force',
  },
  {
    id: 'INC-2844', vehicle: 'CAM-008', driver: 'Felix Abebe',
    type: 'Extended Idle Event', severity: 'warning',
    timestamp: '2026-07-07 18:55:10', lat: 37.762, lng: -122.428,
    address: 'Mission St & 16th St, SF',
    detail: 'Engine idled for 38 consecutive minutes — outside permitted idle zone',
    peakValue: '38', unit: 'min idle',
  },
  {
    id: 'INC-2843', vehicle: 'CAM-001', driver: 'Diego Morales',
    type: 'Geofence Violation', severity: 'warning',
    timestamp: '2026-07-07 11:02:33', lat: 37.774, lng: -122.431,
    address: 'Van Ness Ave & Sacramento St, SF',
    detail: 'Vehicle exited Zone B perimeter at 08:47 — unauthorized route deviation',
    peakValue: '340', unit: 'm off-route',
  },
]

function generateIncidentChart(incident) {
  const points = []
  for (let i = 0; i <= 60; i++) {
    const t = `${Math.floor(i / 60) === 0 ? '00' : '01'}:${String(i % 60).padStart(2, '0')}`
    let value
    if (incident.type.includes('Overspeed')) {
      const peak = i >= 20 && i <= 54 ? 89 + Math.sin((i - 20) * 0.2) * 5 : 65 + (Math.random() - 0.5) * 8
      value = Math.round(peak)
    } else if (incident.type.includes('Braking')) {
      const peak = i === 28 ? -42 : i === 29 ? -38 : i === 27 ? -15 : Math.round((Math.random() - 0.5) * 6)
      value = peak
    } else if (incident.type.includes('Acceleration')) {
      const peak = i === 22 ? 38 : i === 23 ? 32 : i === 21 ? 12 : Math.round((Math.random() - 0.5) * 5)
      value = peak
    } else if (incident.type.includes('Idle')) {
      value = i > 5 ? 0 : Math.round(10 + Math.random() * 5)
    } else {
      value = Math.round(60 + Math.sin(i * 0.1) * 15 + (Math.random() - 0.5) * 8)
    }
    points.push({ t, value })
  }
  return points
}

function MapFocus({ lat, lng }) {
  const map = useMap()
  useEffect(() => {
    if (lat !== undefined && lng !== undefined) {
      map.setView([lat, lng], 15, { animate: true, duration: 0.6 })
    }
  }, [lat, lng, map])
  return null
}

function MicroMap({ incident }) {
  const [mapStyle, setMapStyle] = useState('light')

  const mapProviders = {
    light: {
      url: "https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png",
      attr: "&copy; OpenStreetMap France | &copy; OpenStreetMap contributors"
    },
    satellite: {
      url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      attr: "Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS"
    }
  }

  const icon = useMemo(() => L.divIcon({
    html: `
      <div style="position: relative; width: 32px; height: 32px;">
        <svg width="32" height="32" viewBox="0 0 32 32" style="position: absolute; top: -16px; left: -16px;">
          <circle cx="16" cy="16" r="12" fill="rgba(220,38,38,0.18)" stroke="rgba(220,38,38,0.45)" stroke-width="1.5" />
          <circle cx="16" cy="16" r="4" fill="#dc2626" stroke="#ffffff" stroke-width="1.5" />
        </svg>
      </div>
    `,
    className: '',
    iconSize: [32, 32],
    iconAnchor: [0, 0],
  }), [])

  return (
    <div className="w-full h-full relative" style={{ zIndex: 0 }}>
      <MapContainer
        center={[incident.lat, incident.lng]}
        zoom={15}
        style={{ width: '100%', height: '100%', background: '#e2e8f0' }}
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer
          url={mapProviders[mapStyle].url}
          subdomains={mapStyle === 'light' ? 'abc' : undefined}
          maxZoom={mapStyle === 'light' ? 20 : 18}
          keepBuffer={8}
          updateWhenIdle={true}
        />
        <Marker position={[incident.lat, incident.lng]} icon={icon} />
        <MapFocus lat={incident.lat} lng={incident.lng} />
      </MapContainer>

      {/* Map style switcher */}
      <div className="absolute top-2.5 right-[130px] z-[500] flex bg-white/90 p-[3px] rounded-lg border border-slate-200 shadow-sm backdrop-blur-sm">
        <button
          onClick={() => setMapStyle('light')}
          className={`px-2 py-0.5 text-[9px] font-semibold tracking-wide rounded-md transition-all duration-100 uppercase ${
            mapStyle === 'light'
              ? 'bg-slate-100 text-slate-800 shadow-xs border border-slate-200/50'
              : 'text-slate-500 hover:text-slate-750'
          }`}
        >
          Map
        </button>
        <button
          onClick={() => setMapStyle('satellite')}
          className={`px-2 py-0.5 text-[9px] font-semibold tracking-wide rounded-md transition-all duration-100 uppercase ${
            mapStyle === 'satellite'
              ? 'bg-slate-100 text-slate-800 shadow-xs border border-slate-200/50'
              : 'text-slate-500 hover:text-slate-750'
          }`}
        >
          Sat
        </button>
      </div>

      {/* Floating incident popover card inside map container — clean white style */}
      <div className="absolute bottom-3 left-3 z-[500] bg-white/90 border border-slate-200 text-slate-900 shadow-md rounded-lg p-3 min-w-[170px] pointer-events-none">
        <div className="font-bold text-red-600 text-[11px] mb-0.5">{incident.id}</div>
        <div className="text-[11px] text-slate-700 font-semibold mb-1">{incident.type}</div>
        <div className="mono text-[9px] text-slate-500">{incident.lat.toFixed(4)}, {incident.lng.toFixed(4)}</div>
      </div>
    </div>
  )
}

export default function ForensicAudit({ initialIncidentId, setInitialIncidentId }) {
  const [incidents, setIncidents] = useState(INCIDENTS)
  const [selectedIncident, setSelectedIncident] = useState(INCIDENTS[0])
  const [filterSev, setFilterSev] = useState('all')
  const [filterVehicle, setFilterVehicle] = useState('all')
  const [sliderPos, setSliderPos] = useState(28)

  // Fetch live incidents from MongoDB
  useEffect(() => {
    const fetchIncidents = async () => {
      try {
        const res = await fetch('/api/v2/incidents')
        if (res.ok) {
          const data = await res.json()
          setIncidents(prev => {
            const merged = [...data, ...INCIDENTS]
            const unique = []
            const ids = new Set()
            for (const item of merged) {
              if (!ids.has(item.id)) {
                ids.add(item.id)
                unique.push(item)
              }
            }
            return unique
          })
        }
      } catch (err) {
        console.error('Error fetching incidents:', err)
      }
    }
    fetchIncidents()
  }, [])

  // Auto-select initial incident when redirected
  useEffect(() => {
    if (initialIncidentId) {
      const found = incidents.find(i => i.id === initialIncidentId)
      if (found) {
        setSelectedIncident(found)
        const isBraking = found.type.includes('Braking')
        const isAccel = found.type.includes('Acceleration')
        const peak = isBraking ? 28 : isAccel ? 22 : found.type.includes('Overspeed') ? 37 : 30
        setSliderPos(peak)
        setInitialIncidentId(null)
      }
    }
  }, [initialIncidentId, incidents, setInitialIncidentId])

  const chartData = useMemo(() => generateIncidentChart(selectedIncident), [selectedIncident])

  const filtered = incidents.filter(i => {
    const matchSev = filterSev === 'all' || i.severity === filterSev
    const matchVeh = filterVehicle === 'all' || i.vehicle === filterVehicle
    return matchSev && matchVeh
  })

  const isPeakBraking = selectedIncident.type.includes('Braking')
  const isPeakAccel = selectedIncident.type.includes('Acceleration')
  const peakLine = isPeakBraking ? 28 : isPeakAccel ? 22 : selectedIncident.type.includes('Overspeed') ? 37 : null

  return (
    <div className="flex h-full overflow-hidden" style={{ background: 'var(--bg-base)' }}>

      {/* Left: Alert Search Panel */}
      <div className="w-[280px] shrink-0 flex flex-col bg-white" style={{ borderRight: '1px solid #e2e8f0' }}>
        <div className="py-[13px] px-3.5 border-b border-slate-200">
          <div className="text-[10px] font-semibold tracking-wider text-slate-500 uppercase mb-2">INCIDENT LOG</div>
          <div className="flex gap-[3px] mb-2">
            {['all', 'critical', 'warning'].map(s => {
              const isActive = filterSev === s
              const activeStyles = {
                all:      { bg: '#f1f5f9', text: '#334155', border: '#cbd5e1' },
                critical: { bg: '#fee2e2', text: '#991b1b', border: '#fca5a5' },
                warning:  { bg: '#fef3c7', text: '#92400e', border: '#fcd34d' },
              }
              const styles = activeStyles[s]
              return (
                <button
                  key={s}
                  onClick={() => setFilterSev(s)}
                  style={isActive
                    ? { background: styles.bg, color: styles.text, borderColor: styles.border }
                    : { background: 'transparent', color: '#94a3b8', borderColor: '#e2e8f0' }
                  }
                  className="flex-1 py-1 rounded-full border text-[9px] font-semibold cursor-pointer tracking-wide uppercase transition-all duration-100"
                >
                  {s}
                </button>
              )
            })}
          </div>
          <select
            value={filterVehicle}
            onChange={e => setFilterVehicle(e.target.value)}
            className="w-full py-1.5 px-2.5 rounded-lg text-slate-700 text-[10px] mono outline-none cursor-pointer"
            style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}
          >
            <option value="all">All Vehicles</option>
            {FLEET_VEHICLES.map(v => <option key={v.id} value={v.id}>{v.id} — {v.driver}</option>)}
          </select>
        </div>

        <div className="flex-1 overflow-y-auto py-1">
          {filtered.map(incident => {
            const isActive = selectedIncident.id === incident.id
            const severity = incident.severity?.toLowerCase() || 'warning'
            const color = severity === 'critical' ? '#dc2626' : '#d97706'
            const badgeClass = severity === 'critical'
              ? 'bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.5 rounded text-[10px] font-bold font-sans uppercase'
              : 'bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-bold font-sans uppercase'
            return (
              <div
                key={incident.id}
                onClick={() => { setSelectedIncident(incident); setSliderPos(peakLine ?? 30) }}
                style={{
                  borderLeftColor: isActive ? color : 'transparent',
                  background: isActive ? '#f8fafc' : 'transparent',
                }}
                className="py-2.5 px-3.5 border-l-2 cursor-pointer transition-all duration-100"
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="mono text-[10px] font-bold text-slate-800">{incident.id}</span>
                  <span className={badgeClass}>{severity}</span>
                </div>
                <div className="text-[11px] font-semibold text-slate-800 mb-1 leading-tight">{incident.type}</div>
                <div className="flex items-center gap-1.5 text-[9px] text-slate-500">
                  <span className="mono font-semibold" style={{ color: color }}>{incident.vehicle}</span>
                  <span>·</span>
                  <span>{incident.timestamp.split(' ')[1]}</span>
                </div>
              </div>
            )
          })}
        </div>

        <div className="py-2.5 px-3.5 border-t border-slate-200 text-[9px] text-slate-500 mono">
          {filtered.length} incidents · {filtered.filter(i => i.severity?.toLowerCase() === 'critical').length} critical
        </div>
      </div>

      {/* Right: Replay Panel */}
      <div className="flex-1 flex flex-col p-4 gap-4 overflow-hidden" style={{ background: '#f1f5f9' }}>
        {/* Incident Header */}
        <div className="bg-slate-50/50 border border-slate-200/60 rounded-xl p-4 shrink-0">
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-1.5">
                <span className="mono text-[11px] font-bold text-red-600">{selectedIncident.id}</span>
                <span className={selectedIncident.severity?.toLowerCase() === 'critical'
                  ? 'bg-red-50 text-red-700 border border-red-200 px-1.5 py-0.5 rounded text-[10px] font-bold font-sans uppercase'
                  : 'bg-amber-50 text-amber-700 border border-amber-200 px-1.5 py-0.5 rounded text-[10px] font-bold font-sans uppercase'
                }>
                  {selectedIncident.severity?.toLowerCase() || 'warning'}
                </span>
              </div>
              <div className="text-[14px] font-bold text-slate-800 mb-0.5">{selectedIncident.type}</div>
              <div className="text-[10px] text-slate-500 leading-tight">{selectedIncident.detail}</div>
            </div>
            <div className="text-right shrink-0">
              <div className="mono text-[10px] text-slate-500 mb-0.5">{selectedIncident.timestamp}</div>
              <div className="text-[11px] font-semibold text-slate-700">{selectedIncident.driver} · {selectedIncident.vehicle}</div>
              <div className="text-[10px] text-slate-500 mt-0.5">{selectedIncident.address}</div>
            </div>
          </div>
        </div>

        {/* Split Window */}
        <div className="flex-1 flex flex-col gap-4 overflow-hidden">

          {/* Top: Micro Map */}
          <div className="flex-1 w-full relative border border-slate-200 rounded-xl overflow-hidden shadow-sm" style={{ background: '#f8fafc' }}>
            <div className="absolute top-2.5 left-3 z-[500] text-[9px] mono text-slate-700 bg-white/90 py-[3px] px-2.5 rounded-md border border-slate-200 shadow-sm">
              INCIDENT LOCATION — FORENSIC MAP VIEW
            </div>
            <div className="absolute top-2.5 right-3 z-[500] flex gap-1.5">
              <div className="text-[9px] mono bg-rose-50 py-[3px] px-2.5 rounded-md border border-rose-200 text-rose-700 shadow-sm font-semibold">
                PEAK: {selectedIncident.peakValue} {selectedIncident.unit}
              </div>
            </div>
            <MicroMap incident={selectedIncident} />
          </div>

          {/* Bottom: Time-slider Chart */}
          <div className="h-[220px] shrink-0 py-3.5 px-5 bg-white border border-slate-200 rounded-xl shadow-sm w-full">
            <div className="flex items-center justify-between mb-2">
              <div>
                <div className="text-[10px] font-semibold tracking-wider text-slate-700">
                  60-SECOND REPLAY — {selectedIncident.type.toUpperCase()}
                </div>
                <div className="text-[9px] text-slate-500 mt-0.5">
                  T+{String(sliderPos).padStart(2, '0')}s cursor · {selectedIncident.id}
                </div>
              </div>
              <div className="flex gap-2 items-center">
                <span className="text-[9px] text-slate-500">T+00</span>
                <input
                  type="range" min={0} max={60} value={sliderPos}
                  onChange={e => setSliderPos(Number(e.target.value))}
                  className="w-[180px] accent-red-600 cursor-pointer"
                />
                <span className="text-[9px] text-slate-500">T+60</span>
              </div>
            </div>
            <ResponsiveContainer width="100%" height={130}>
              <AreaChart data={chartData} margin={{ top: 4, right: 12, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="incGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={selectedIncident.severity?.toLowerCase() === 'critical' ? '#dc2626' : '#d97706'} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={selectedIncident.severity?.toLowerCase() === 'critical' ? '#dc2626' : '#d97706'} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="2 4" stroke="#f1f5f9" vertical={false} />
                <XAxis dataKey="t" tick={{ fill: '#94a3b8', fontSize: 8, fontFamily: 'Geist Mono, monospace' }} tickLine={false} axisLine={false} interval={9} />
                <YAxis tick={{ fill: '#94a3b8', fontSize: 8, fontFamily: 'Geist Mono, monospace' }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 8, fontSize: 10, fontFamily: 'Geist Mono, monospace', color: '#0f172a', padding: '6px 10px', boxShadow: '0 4px 6px rgba(15,23,42,0.08)' }}
                  formatter={(v) => [`${v} ${selectedIncident.unit}`, selectedIncident.type]}
                />
                {peakLine !== null && (
                  <ReferenceLine x={chartData[peakLine]?.t} stroke="#dc2626" strokeDasharray="3 3" strokeWidth={1.5} label={{ value: 'PEAK', position: 'top', fill: '#dc2626', fontSize: 8, fontFamily: 'Geist Mono, monospace', fontWeight: 'bold' }} />
                )}
                <ReferenceLine x={chartData[sliderPos]?.t} stroke="#2563eb" strokeWidth={1.5} label={{ value: `T+${sliderPos}s`, position: 'insideTopLeft', fill: '#2563eb', fontSize: 8, fontFamily: 'Geist Mono, monospace', fontWeight: 'bold' }} />
                <Area
                  type="monotone" dataKey="value"
                  stroke={selectedIncident.severity?.toLowerCase() === 'critical' ? '#dc2626' : '#d97706'}
                  strokeWidth={1.8} fill="url(#incGrad)" dot={false} isAnimationActive={false}
                  name={selectedIncident.unit}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  )
}
