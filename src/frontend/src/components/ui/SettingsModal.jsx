import React, { useEffect, useRef } from 'react'
import { X, Gauge, AlertTriangle, ToggleLeft, ToggleRight, Zap } from 'lucide-react'
import { useSettings } from '../../context/SettingsContext'

export default function SettingsModal({ onClose }) {
  const { simSpeed, setSimSpeed, maxSpeedThreshold, setMaxSpeedThreshold, roundDecimals, setRoundDecimals } = useSettings()
  const overlayRef = useRef(null)

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [onClose])

  // Close on outside click
  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) onClose()
  }

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-[9999] flex items-end justify-start bg-slate-900/20 backdrop-blur-[1px]"
    >
      {/* Panel — anchors bottom-left to match the sidebar */}
      <div
        className="ml-[216px] mb-[52px] w-[300px] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden p-6"
        style={{
          animation: 'slideUpFade 0.18s ease-out both',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-[6px] bg-emerald-50 border border-emerald-200 flex items-center justify-center">
              <Zap size={10} className="text-emerald-600" />
            </div>
            <span className="text-[12px] font-bold tracking-[0.05em] text-slate-900">Fleet Settings</span>
          </div>
          <button
            onClick={onClose}
            className="w-5 h-5 rounded-md flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-all duration-100"
          >
            <X size={11} />
          </button>
        </div>

        {/* Body */}
        <div className="py-4 flex flex-col gap-5">

          {/* ─── Sim Speed ─── */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5">
                <Gauge size={11} className="text-amber-600 opacity-80" />
                <span className="text-[11px] font-semibold text-slate-800 tracking-[0.03em]">Sim Speed</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="mono text-[13px] font-bold text-amber-600">{simSpeed}</span>
                <span className="text-[9px] text-slate-500 font-semibold uppercase">s / tick</span>
              </div>
            </div>
            <div className="relative">
              <input
                id="settings-sim-speed"
                type="range"
                min={1} max={10} step={1}
                value={simSpeed}
                onChange={e => setSimSpeed(Number(e.target.value))}
                className="w-full h-[3px] rounded-full outline-none cursor-pointer appearance-none bg-slate-100"
                style={{
                  background: `linear-gradient(to right, #d97706 0%, #d97706 ${(simSpeed - 1) / 9 * 100}%, #e2e8f0 ${(simSpeed - 1) / 9 * 100}%, #e2e8f0 100%)`,
                  accentColor: '#d97706',
                }}
              />
            </div>
            <p className="text-slate-500 font-normal text-xs leading-relaxed mt-1.5">Interval between SSE telemetry ticks shown in the live chart.</p>
          </div>
 
          {/* Divider */}
          <div className="h-px bg-slate-100" />
 
          {/* ─── Max Speed Threshold ─── */}
          <div>
            <div className="flex items-center justify-between gap-4 mb-2">
              <div className="flex items-center gap-1.5">
                <AlertTriangle size={11} className="text-red-600 opacity-80" />
                <span className="text-[11px] font-semibold text-slate-800 tracking-[0.03em]">Speed Alert Threshold</span>
              </div>
              <div className="flex items-center gap-1.5 max-w-[100px] shrink-0">
                <input
                  id="settings-speed-threshold"
                  type="number"
                  min={30} max={150} step={5}
                  value={maxSpeedThreshold}
                  onChange={e => setMaxSpeedThreshold(Math.min(150, Math.max(30, Number(e.target.value))))}
                  className="w-full text-center bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-slate-900 font-medium text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-colors"
                />
                <span className="text-[9px] text-slate-500 font-semibold mono uppercase">km/h</span>
              </div>
            </div>
            <p className="text-slate-500 font-normal text-xs leading-relaxed mt-1.5">Vehicle rows and badges turn red when speed exceeds this value.</p>
          </div>
 
          {/* Divider */}
          <div className="h-px bg-slate-100" />
 
          {/* ─── Round Decimals Toggle ─── */}
          <div>
            <div
              className="flex items-center justify-between cursor-pointer group"
              onClick={() => setRoundDecimals(v => !v)}
            >
              <div>
                <div className="flex items-center gap-1.5 mb-0.5">
                  {roundDecimals
                    ? <ToggleRight size={14} className="text-emerald-600" />
                    : <ToggleLeft  size={14} className="text-slate-400" />
                  }
                  <span className="text-[11px] font-semibold text-slate-800 tracking-[0.03em]">Round Decimals</span>
                </div>
                <p className="text-slate-500 font-normal text-xs leading-relaxed pl-[18px]">
                  {roundDecimals ? 'ON — 1 decimal (84.3 km/h)' : 'OFF — raw precision'}
                </p>
              </div>
              <div className={`w-9 h-5 rounded-full flex items-center transition-all duration-200 px-0.5 ${roundDecimals ? 'bg-emerald-100 border border-emerald-200' : 'bg-slate-100 border border-slate-200'}`}>
                <div className={`w-3.5 h-3.5 rounded-full transition-all duration-200 shadow-sm ${roundDecimals ? 'translate-x-4 bg-emerald-600' : 'translate-x-0 bg-slate-400'}`} />
              </div>
            </div>
          </div>

        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-[9px] text-slate-400">Changes apply instantly · No restart required</span>
          <button
            onClick={onClose}
            className="py-1.5 px-3.5 rounded-lg bg-emerald-600 text-white text-[10px] font-semibold hover:bg-emerald-700 transition-all duration-100 shadow-sm border-none"
          >
            Done
          </button>
        </div>
      </div>

      <style>{`
        @keyframes slideUpFade {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
      `}</style>
    </div>
  )
}
