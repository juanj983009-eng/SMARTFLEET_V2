import React, { useState, useEffect } from 'react'
import { Gauge, Activity, Fuel, Thermometer, ShieldCheck, Layers } from 'lucide-react'

export default function VehicleDashboardDrawer({ vehicle, isOpen, onClose }) {
  const [dbData, setDbData] = useState(null)
  const [loading, setLoading] = useState(false)

  // Anti-Flicker: Only trigger API fetch when drawer opens or vehicle.id changes
  const vehicleId = vehicle?.id || null
  useEffect(() => {
    if (isOpen && vehicleId) {
      setLoading(true)
      fetch(`/api/v2/vehicles/${vehicleId}/dashboard`)
        .then(res => {
          if (res.ok) return res.json()
          throw new Error('Error loading dashboard data')
        })
        .then(data => {
          setDbData(data)
          setLoading(false)
        })
        .catch(err => {
          console.error(err)
          setLoading(false)
        })
    }
  }, [isOpen, vehicleId])

  // Status mapping
  const STATUS_CONFIG = {
    active:   { label: 'Active', bg: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
    idling:   { label: 'Idling', bg: 'bg-amber-50 text-amber-800 border-amber-200' },
    inactive: { label: 'Offline', bg: 'bg-slate-100 text-slate-600 border-slate-200' },
    alert:    { label: 'Alert', bg: 'bg-rose-50 text-rose-800 border-rose-200' }
  }
  const status = vehicle?.status || 'inactive'
  const config = STATUS_CONFIG[status] || STATUS_CONFIG.inactive

  // Diagnostics view logic
  const temp = vehicle?.temperature !== undefined ? parseFloat(vehicle.temperature) : 80.0
  const isOverHeat = temp > 80.0
  const engineColor = isOverHeat ? 'rgba(244, 63, 94, 0.1)' : '#f8fafc'
  const engineStroke = isOverHeat ? '#f43f5e' : '#cbd5e1'

  // Metric variables
  const speed = vehicle?.speed !== undefined ? parseFloat(vehicle.speed) : 0.0
  const rpm = vehicle?.rpm !== undefined ? parseFloat(vehicle.rpm) : 0.0
  const fuel = vehicle?.fuel !== undefined ? parseFloat(vehicle.fuel) : 100.0
  const tempVal = vehicle?.temperature !== undefined ? parseFloat(vehicle.temperature) : 80.0

  const metrics = [
    {
      label: 'Speed',
      val: `${speed.toFixed(1)} km/h`,
      isWarning: speed > 80,
      icon: <Gauge className={`w-5 h-5 transition-transform duration-300 ${speed > 0 ? 'scale-110' : ''}`} />,
    },
    {
      label: 'Engine RPM',
      val: `${Math.round(rpm)} RPM`,
      isWarning: rpm > 2500,
      icon: <Activity className={`w-5 h-5 transition-all duration-300 ${rpm > 0 ? 'animate-pulse' : ''}`} />,
    },
    {
      label: 'Fuel Level',
      val: `${fuel.toFixed(1)}%`,
      isWarning: fuel < 30,
      icon: <Fuel className="w-5 h-5" />,
    },
    {
      label: 'Coolant Temp',
      val: `${tempVal.toFixed(1)} °C`,
      isWarning: tempVal > 80,
      icon: <Thermometer className="w-5 h-5" />,
    },
    {
      label: 'Pressure Status',
      val: status === 'active' ? '36.5 PSI' : '36.0 PSI',
      isWarning: false,
      icon: <ShieldCheck className="w-5 h-5" />,
    },
    {
      label: 'Odometer',
      val: '84,329.1 km',
      isWarning: false,
      icon: <Layers className="w-5 h-5" />,
    }
  ]

  // Wheel horizontal centers for 2D profile view (Y is locked at 32.5)
  const wheelXList = [16, 26, 56, 66, 88, 104]

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div 
          onClick={onClose}
          className="fixed inset-0 bg-slate-900/20 backdrop-blur-xs z-[9998] transition-opacity duration-500"
        />
      )}

      {/* Drawer Container (Enterprise White Clean Design) */}
      <div 
        className={`fixed top-0 right-0 h-screen w-[440px] bg-white text-slate-800 shadow-2xl z-[9999] border-l border-slate-200 flex flex-col transform transition-transform duration-500 ease-out ${
          isOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        {/* Header (Top Block) */}
        <div className="p-5 border-b border-slate-100 bg-slate-50/80 relative">
          <button 
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-slate-600 transition-colors p-1.5 rounded-lg hover:bg-slate-150"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div className="flex items-center gap-2.5 mb-3">
            <h2 className="text-xl font-bold text-slate-900 mono tracking-wide">{vehicle?.id || 'CAM-000'}</h2>
            <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.bg}`}>
              {config.label}
            </span>
          </div>

          {/* Driver Card */}
          <div className="flex items-center gap-4 bg-white p-3.5 rounded-xl border border-slate-100 shadow-xs mt-3">
            <div className="w-11 h-11 rounded-full bg-slate-50 flex items-center justify-center font-bold text-slate-700 text-base border border-slate-200 shadow-inner">
              {dbData?.driver?.nombre ? dbData.driver.nombre.split(' ').map(n => n[0]).join('') : 'D'}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-sm font-semibold text-slate-800 truncate">
                {dbData?.driver?.nombre || 'Loading Driver...'}
              </div>
              <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                Lic: {dbData?.driver?.licencia || '...'} | Tel: {dbData?.driver?.telefono || '...'}
              </div>
            </div>
            
            {/* Safety Score Pill */}
            <div className="text-right shrink-0">
              <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5">Score</span>
              <span className={`px-2 py-0.5 rounded text-xs font-bold font-mono ${
                (dbData?.driver?.safety_score || 95) >= 85 
                  ? 'bg-emerald-50 text-emerald-800' 
                  : (dbData?.driver?.safety_score || 95) >= 70
                    ? 'bg-amber-50 text-amber-800' 
                    : 'bg-rose-50 text-rose-800'
              }`}>
                {loading ? '...' : `${dbData?.driver?.safety_score || 95}/100`}
              </span>
            </div>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          
          {/* Telemetry (Middle Block) */}
          <div>
            <h3 className="text-[10px] font-bold tracking-wider text-slate-400 uppercase mb-3 font-sans">Real-Time Telemetry</h3>
            <div className="grid grid-cols-2 gap-3">
              {metrics.map(item => {
                const cardBg = item.isWarning 
                  ? 'bg-rose-50/30 shadow-sm shadow-rose-500/5' 
                  : 'bg-slate-50/40 hover:shadow-sm'
                const cardBorder = item.isWarning 
                  ? 'border border-rose-200' 
                  : 'border border-slate-200/80 hover:border-emerald-200'
                const iconColor = item.isWarning ? 'text-rose-600' : 'text-emerald-600'
                const valueColor = item.isWarning ? 'text-rose-600' : 'text-slate-800'
                const pulseClass = item.isWarning ? 'animate-pulse' : ''

                return (
                  <div 
                    key={item.label} 
                    className={`p-3.5 rounded-xl transition-all duration-300 ease-in-out ${cardBg} ${cardBorder} ${pulseClass} flex items-center gap-3.5`}
                  >
                    <span className={`${iconColor} transition-colors duration-300`}>{item.icon}</span>
                    <div>
                      <span className="text-[9px] uppercase font-bold tracking-wider text-slate-400 block mb-0.5 font-sans">{item.label}</span>
                      <span className={`font-bold tracking-tight text-[15px] font-mono transition-colors duration-300 ${valueColor}`}>{item.val}</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* SVG Truck Chassis Diagnostics View (2D Side-View Blueprint) */}
          <div className="bg-slate-50/60 rounded-xl p-6 border border-slate-100 my-4 text-center shadow-xs relative overflow-hidden">
            <div className="text-[10px] uppercase font-bold tracking-wider text-slate-400 mb-4.5 font-sans">Chassis Diagnostics View</div>
            
            <div className="py-2 flex items-center justify-center">
              <svg viewBox="0 0 120 40" className="w-[95%] h-14" stroke="currentColor" fill="none">
                {/* Reference Ground Line */}
                <line x1="2" y1="36.5" x2="118" y2="36.5" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="2 2" />

                {/* 2D Flat Cargo Trailer */}
                <rect x="5" y="6" width="70" height="22" rx="1.5" className="fill-slate-50 stroke-slate-400" strokeWidth="1.2" />
                
                {/* Structural Trailer Ribs (Rivet columns) */}
                <line x1="22.5" y1="6" x2="22.5" y2="28" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="2 2" />
                <line x1="40" y1="6" x2="40" y2="28" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="2 2" />
                <line x1="57.5" y1="6" x2="57.5" y2="28" stroke="#cbd5e1" strokeWidth="0.8" strokeDasharray="2 2" />

                {/* Chassis Main Frame Beam */}
                <rect x="10" y="28" width="85" height="2" className="fill-slate-450 stroke-slate-500" strokeWidth="0.8" />

                {/* Cab Outline */}
                <path d="M 80 28 L 80 12 L 98 12 L 104 18 L 115 18 L 115 28 Z" className="fill-slate-50 stroke-slate-500" strokeWidth="1.2" />
                
                {/* Cabin Windshield and side window */}
                <path d="M 87 14 L 96 14 L 100 19 L 87 19 Z" className="fill-white stroke-slate-400" strokeWidth="0.8" />

                {/* Technical Engine Compartment (High Contrast Diagnostics Block) */}
                <rect 
                  x="102" y="20" width="12" height="7.5" rx="0.5" 
                  fill={engineColor} 
                  stroke={engineStroke} 
                  strokeWidth="1.2" 
                  className={`transition-all duration-500 ${isOverHeat ? 'animate-pulse' : ''}`} 
                />
                <text 
                  x="108" y="25.5" fontSize="4.5" fontFamily="monospace" fontWeight="bold" 
                  fill={engineStroke} 
                  textAnchor="middle" 
                  className="transition-all duration-500"
                >
                  SYS
                </text>

                {/* Perfect Circle Wheels (aligned exactly on the ground line Y=32) */}
                {wheelXList.map((x) => (
                  <g key={x}>
                    {/* Tire rubber */}
                    <circle cx={x} cy="32" r="4.5" className="fill-slate-800 stroke-slate-600" strokeWidth="1.1" />
                    {/* Metal rim */}
                    <circle cx={x} cy="32" r="1.5" className="fill-slate-100 stroke-slate-400" strokeWidth="0.5" />
                  </g>
                ))}
              </svg>
            </div>
            
            <div className="mt-3.5 text-[10px] font-mono text-slate-500">
              Engine System: <span className={`transition-all duration-500 ${isOverHeat ? 'text-rose-500 font-bold' : 'text-emerald-500 font-bold'}`}>
                {isOverHeat ? 'OVERHEAT WARNING' : 'OPERATIONAL'}
              </span> ({temp.toFixed(1)}°C)
            </div>
          </div>

          {/* Incident Timeline (Bottom Block) */}
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <h3 className="text-[10px] font-bold tracking-wider text-slate-400 uppercase font-sans">Audit Incident Log</h3>
              <span className="text-[9px] text-slate-400 mono">MongoDB Log</span>
            </div>

            {loading ? (
              <div className="py-6 text-center text-xs text-slate-400">Loading incident history...</div>
            ) : dbData?.recent_incidents?.length > 0 ? (
              <div className="space-y-3">
                {dbData.recent_incidents.map((inc, idx) => {
                  const isCrit = inc.severity === 'critical'
                  return (
                    <div 
                      key={inc.id || idx} 
                      className={`pl-4 border-l-2 py-2.5 px-3 rounded-r-xl transition-all ${
                        isCrit ? 'border-rose-500 bg-rose-50/30' : 'border-amber-500 bg-amber-50/30'
                      }`}
                    >
                      <div className="text-xs">
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="font-semibold text-slate-800">{inc.type}</span>
                          <span className="text-[9.5px] text-slate-400 font-mono">{inc.timestamp}</span>
                        </div>
                        <p className="text-slate-600 text-[11px] leading-relaxed mb-1.5">{inc.detail}</p>
                        <div className="text-[9px] font-semibold text-slate-400 flex items-center gap-1.5">
                          <span>📍 {inc.address || 'San Francisco, CA'}</span>
                          <span>•</span>
                          <span>Value: {inc.peakValue || '—'}{inc.unit || ''}</span>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="py-8 bg-slate-50/40 rounded-xl border border-dashed border-slate-200 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-1">
                <span>🛡️ No critical incidents recorded</span>
                <span className="text-[9.5px] text-slate-400">This vehicle operates within normal thresholds.</span>
              </div>
            )}
          </div>

        </div>

        {/* Footer (Actions) */}
        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex gap-2">
          <button 
            onClick={onClose}
            className="flex-1 py-2 px-3 text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 hover:text-slate-800 transition-colors rounded-lg shadow-xs"
          >
            Dismiss
          </button>
        </div>
      </div>
    </>
  )
}
