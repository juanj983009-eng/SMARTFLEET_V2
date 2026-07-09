import React, { useEffect, useRef, useMemo, useState } from 'react'
import { MapContainer, TileLayer, Marker, useMap } from 'react-leaflet'
import L from 'leaflet'
import { STATUS_COLOR } from '../data/fleet'

// ─── Keep the exported helpers so ForensicAudit.jsx's MicroMap still compiles ─
export const LAT_MIN = 37.755, LAT_MAX = 37.800
export const LNG_MIN = -122.465, LNG_MAX = -122.395

export function projectLatLng(
  lat, lng,
  latMin, latMax,
  lngMin, lngMax,
  width, height,
  paddingLeft = 0,
  paddingTop = 0
) {
  const x = paddingLeft + ((lng - lngMin) / (lngMax - lngMin)) * width
  const y = paddingTop + ((latMax - lat) / (latMax - latMin)) * height
  return { x, y }
}

const MAP_PROVIDERS = {
  light: {
    url: "https://{s}.tile.openstreetmap.fr/osmfr/{z}/{x}/{y}.png",
    attr: "&copy; OpenStreetMap France | &copy; OpenStreetMap contributors"
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attr: "Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community"
  }
}

const SF_CENTER = [37.7749, -122.4194]
const DEFAULT_ZOOM = 13

// ─── Build a custom SVG DivIcon for each vehicle ────────────────────────────
function buildIcon(status, isSelected, heading) {
  const color =
    status === 'active'   ? '#10b981' :
    status === 'alert'    ? '#ef4444' :
    status === 'idling'   ? '#f59e0b' :
                            '#52525b'

  const isMoving = status === 'active' || status === 'alert'
  const size     = isSelected ? 22 : 16
  const pulse    = isMoving && !isSelected

  // Direction tick end-point (rotated by heading)
  const headRad  = ((heading ?? 0) - 90) * Math.PI / 180
  const tickLen  = size * 0.65
  const tx       = Math.cos(headRad) * tickLen
  const ty       = Math.sin(headRad) * tickLen

  const outerR   = size / 2
  const innerR   = size / 5
  
  const totalSize = 32
  const cx = 16
  const cy = 16
 
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${totalSize}" height="${totalSize}" viewBox="0 0 ${totalSize} ${totalSize}">
  <defs>
    <filter id="glow-${status}" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="${isSelected ? 3 : 1.5}" result="blur"/>
      <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    ${pulse ? `
    <animate attributeName="r" from="${outerR * 1.1}" to="${outerR * 2.2}"
      dur="1.8s" repeatCount="indefinite" id="pa"/>` : ''}
  </defs>

  ${isSelected ? `
  <!-- Selection ring outer -->
  <circle cx="${cx}" cy="${cy}" r="${outerR + 5}"
    fill="none" stroke="${color}" stroke-width="1" opacity="0.2"/>
  <circle cx="${cx}" cy="${cy}" r="${outerR + 2}"
    fill="none" stroke="${color}" stroke-width="1" opacity="0.4"/>` : ''}

  ${pulse ? `
  <!-- Pulse ring -->
  <circle cx="${cx}" cy="${cy}" r="${outerR}" fill="${color}" opacity="0.0">
    <animate attributeName="r" values="${outerR};${outerR * 2.4}" dur="1.8s" repeatCount="indefinite"/>
    <animate attributeName="opacity" values="0.35;0" dur="1.8s" repeatCount="indefinite"/>
  </circle>` : ''}

  <!-- Marker body -->
  <circle cx="${cx}" cy="${cy}" r="${outerR}"
    fill="${color}" opacity="${status === 'inactive' ? 0.35 : 1}"
    filter="url(#glow-${status})"/>

  <!-- Inner dot -->
  <circle cx="${cx}" cy="${cy}" r="${innerR}" fill="rgba(0,0,0,0.55)"/>

  ${status !== 'inactive' ? `
  <!-- Direction tick -->
  <line x1="${cx}" y1="${cy}" x2="${cx + tx}" y2="${cy + ty}"
    stroke="${color}" stroke-width="1.8" stroke-linecap="round" opacity="0.75"/>` : ''}
</svg>`

  return L.divIcon({
    html: svg,
    className: '',          // suppress Leaflet's default white box
    iconSize:  [32, 32],
    iconAnchor:[16, 16],    // centre of the marker
    popupAnchor: [0, -16],
  })
}

// ─── Sub-component: smoothly pan/zoom to selected vehicle ───────────────────
function MapFocus({ lat, lng }) {
  const map = useMap()
  useEffect(() => {
    if (lat !== undefined && lng !== undefined) {
      map.panTo([lat, lng], { animate: true, duration: 0.6 })
    }
  }, [lat, lng, map])
  return null
}

// ─── Main component ─────────────────────────────────────────────────────────
export default function SFMap({ vehicles, selected, onSelect, height = 320 }) {
  const [mapStyle, setMapStyle] = useState('light')
  const sel = vehicles.find(v => v.id === selected)

  // Memoize icons per vehicle to avoid flickering on re-renders
  const icons = useMemo(
    () =>
      Object.fromEntries(
        vehicles.map(v => [
          v.id,
          buildIcon(v.status, v.id === selected, v.heading),
        ])
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [vehicles, selected]
  )

  return (
    <div
      className="flex-1 border border-slate-200 rounded-xl overflow-hidden shadow-sm bg-slate-50 relative"
      style={{ minHeight: height, zIndex: 0 }}
    >
      {/* ── HUD overlays (above the map via z-index) ── */}
 
      {/* Top-left label */}
      <div className="absolute top-4 left-4 z-[500] mono text-[9px] tracking-[0.08em] pointer-events-none bg-white/80 backdrop-blur-md border border-slate-200/60 shadow-sm text-slate-800 font-medium px-3 py-1.5 rounded-lg">
        SAN FRANCISCO METRO · LIVE
      </div>
 
      {/* Map style switcher */}
      <div className="absolute top-4 right-[170px] z-[500] flex bg-white/80 p-[3px] rounded-lg border border-slate-200/60 shadow-sm backdrop-blur-md text-slate-800 font-medium">
        <button
          onClick={() => setMapStyle('light')}
          className={`px-2 py-0.5 text-[9px] font-semibold tracking-wide rounded-md transition-all duration-100 uppercase ${
            mapStyle === 'light'
              ? 'bg-slate-100 text-slate-800 shadow-xs border border-slate-200/50'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Map
        </button>
        <button
          onClick={() => setMapStyle('satellite')}
          className={`px-2 py-0.5 text-[9px] font-semibold tracking-wide rounded-md transition-all duration-100 uppercase ${
            mapStyle === 'satellite'
              ? 'bg-slate-100 text-slate-800 shadow-xs border border-slate-200/50'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          Sat
        </button>
      </div>
 
      {/* Top-right live badge */}
      <div className="absolute top-4 right-4 z-[500] mono text-[9px] flex items-center gap-1.5 pointer-events-none bg-white/80 backdrop-blur-md border border-slate-200/60 shadow-sm text-slate-800 font-medium px-3 py-1.5 rounded-lg">
        <span className="w-1.25 h-1.25 rounded-full bg-emerald-500 inline-block animate-pulse-dot" />
        {vehicles.filter(v => v.status !== 'inactive').length} UNITS TRACKED
      </div>
 
      {/* Bottom-left: selected vehicle chip */}
      {sel && (
        <div
          className="absolute bottom-4 left-4 z-[500] min-w-[190px] pointer-events-none bg-white/80 backdrop-blur-md border border-slate-200/60 shadow-sm text-slate-800 font-medium px-3 py-1.5 rounded-lg"
          style={{ borderColor: `${STATUS_COLOR[sel.status]}40` }}
        >
          <div className="flex items-center gap-1.75 mb-1">
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ background: STATUS_COLOR[sel.status] }}
            />
            <span className="mono text-[10px] font-semibold text-slate-800 tracking-[0.04em]">{sel.id}</span>
            <span className="text-[9px] text-slate-500">— {sel.driver}</span>
          </div>
          <div className="flex gap-2.5">
            <span className={`mono text-[11px] ${sel.speed > 80 ? 'text-red-600' : 'text-slate-600'}`}>
              {typeof sel.speed === 'number' ? sel.speed.toFixed(1) : sel.speed}
              <span className="text-[8px] text-slate-500 ml-0.5">km/h</span>
            </span>
            <span className="mono text-[11px] text-slate-600">
              {typeof sel.rpm === 'number' ? Math.round(sel.rpm) : sel.rpm}
              <span className="text-[8px] text-slate-500 ml-0.5">RPM</span>
            </span>
            <span className={`mono text-[11px] ${sel.fuel < 35 ? 'text-amber-600' : 'text-slate-600'}`}>
              {typeof sel.fuel === 'number' ? sel.fuel.toFixed(1) : sel.fuel}
              <span className="text-[8px] text-slate-500 ml-0.5">%</span>
            </span>
          </div>
        </div>
      )}

      {/* ── Leaflet Map ── */}
      <MapContainer
        center={SF_CENTER}
        zoom={DEFAULT_ZOOM}
        style={{ width: '100%', height: '100%', minHeight: height, background: '#e2e8f0' }}
        zoomControl={false}
        attributionControl={false}
      >
        <TileLayer
          url={MAP_PROVIDERS[mapStyle].url}
          subdomains={mapStyle === 'light' ? 'abc' : undefined}
          maxZoom={mapStyle === 'light' ? 20 : 18}
          keepBuffer={8}
          updateWhenIdle={true}
        />

        {/* Pan to selected vehicle when it changes */}
        {sel && <MapFocus lat={sel.lat} lng={sel.lng} />}

        {/* Vehicle markers */}
        {vehicles.map(v => (
          <Marker
            key={v.id}
            position={[v.lat, v.lng]}
            icon={icons[v.id]}
            eventHandlers={{ click: () => onSelect(v.id) }}
            zIndexOffset={v.id === selected ? 1000 : 0}
          />
        ))}
      </MapContainer>

      {/* Leaflet attribution — light style, matches Positron tileset */}
      <style>{`
        .leaflet-control-attribution {
          background: rgba(255,255,255,0.85) !important;
          color: #94a3b8 !important;
          font-size: 7px !important;
          border-radius: 3px 0 0 0 !important;
          border-top: 1px solid #e2e8f0 !important;
        }
        .leaflet-control-attribution a { color: #64748b !important; }
        .leaflet-container { font-family: inherit; }
      `}</style>
    </div>
  )
}
