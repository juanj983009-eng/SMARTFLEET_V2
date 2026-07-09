import React, { useState, useEffect } from 'react'
import { Radio, Activity, Users, History, Settings } from 'lucide-react'
import SettingsModal from './ui/SettingsModal'
import { VEHICLES } from '../data/fleet'

const NAV = [
  { id: 'live',      label: 'Live Monitoring', sub: 'Active Tracking',   Icon: Radio    },
  { id: 'telemetry', label: 'Telemetry',        sub: 'Asset Diagnostics', Icon: Activity },
  { id: 'drivers',   label: 'Driver Scoring',   sub: 'Behavior Module',   Icon: Users    },
  { id: 'forensic',  label: 'Forensic Audit',   sub: 'Incident Replay',   Icon: History  },
]

export default function Sidebar({ active, onNav, vehicles }) {
  const currentVehicles = vehicles && vehicles.length > 0 ? vehicles : VEHICLES
  const activeCount = currentVehicles.filter(v => v.status === 'active').length
  const idlingCount = currentVehicles.filter(v => v.status === 'idling').length
  const alertCount = currentVehicles.filter(v => v.status === 'alert').length
  const offlineCount = currentVehicles.filter(v => v.status === 'inactive').length

  const fleetStats = [
    { label: 'Active',  n: activeCount,  bg: '#ecfdf5', text: '#065f46', border: '#a7f3d0', dot: '#10b981' },
    { label: 'Idling',  n: idlingCount,  bg: '#fffbeb', text: '#92400e', border: '#fde68a', dot: '#f59e0b' },
    { label: 'Alert',   n: alertCount,   bg: '#fff1f2', text: '#9f1239', border: '#fecdd3', dot: '#f43f5e' },
    { label: 'Offline', n: offlineCount, bg: '#f8fafc', text: '#475569', border: '#e2e8f0', dot: '#94a3b8' },
  ]

  const [time, setTime] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  )
  const [settingsOpen, setSettingsOpen] = useState(false)

  useEffect(() => {
    const id = setInterval(() => {
      setTime(
        new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
      )
    }, 1000)
    return () => clearInterval(id)
  }, [])

  return (
    <>
      {/* ── White sidebar — full Enterprise Slate light mode ── */}
      <aside className="w-[216px] shrink-0 flex flex-col h-screen overflow-hidden bg-slate-50 border-r border-slate-200">
 
         {/* ── Wordmark ── */}
         <div className="pt-[18px] px-4 pb-[14px]" style={{ borderBottom: '1px solid #f1f5f9' }}>
           <div className="flex items-center gap-[9px]">
             <div className="w-[30px] h-[30px] rounded-[7px] bg-gradient-to-br from-[#059669] to-[#10b981] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(5,150,105,0.25)]">
               <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
                 <rect x="1.5" y="5" width="4.5" height="9" rx="1" fill="white" opacity="0.9"/>
                 <rect x="8.5" y="1.5" width="4.5" height="12.5" rx="1" fill="white"/>
               </svg>
             </div>
             <div>
               <div className="text-[12px] font-bold tracking-[0.07em] leading-none text-slate-900">SMARTFLEET</div>
               <div className="text-[9px] font-normal tracking-[0.14em] leading-none mt-[2.5px] text-slate-500">PRO · ENTERPRISE</div>
             </div>
           </div>
         </div>
 
         {/* ── Fleet Overview ── */}
         <div className="py-[11px] px-3.5" style={{ borderBottom: '1px solid #f1f5f9' }}>
           <div className="text-[9px] font-semibold tracking-[0.1em] uppercase mb-2 text-slate-500">Fleet Overview</div>
           <div className="grid grid-cols-2 gap-1.5">
             {fleetStats.map(s => (
               <div
                 key={s.label}
                 className="rounded-lg p-2 flex flex-col gap-0.5 bg-white shadow-sm border transition-all duration-200 hover:shadow-md"
                 style={{
                   borderColor: s.border,
                 }}
               >
                 <div className="flex items-center justify-between">
                   <div className="text-[20px] font-bold mono leading-none tracking-[-0.03em]"
                     style={{ color: s.text }}>{s.n}</div>
                   <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: s.dot }} />
                 </div>
                 <div className="text-[9px] font-medium tracking-[0.03em]"
                   style={{ color: s.text, opacity: 0.75 }}>{s.label}</div>
               </div>
             ))}
           </div>
         </div>
 
         {/* ── Navigation ── */}
         <nav className="flex-1 py-2.5 px-2 overflow-y-auto">
           <div className="text-[9px] font-semibold tracking-[0.1em] uppercase pl-2 mb-1.5 text-slate-500">Views</div>
           <div className="flex flex-col gap-0.5">
             {NAV.map(item => {
               const isActive = active === item.id
               const Icon = item.Icon
               return (
                 <button
                   key={item.id}
                   onClick={() => onNav(item.id)}
                   className={`flex items-center gap-[9px] py-2 px-2.5 rounded-lg transition-all duration-200 w-full text-left border-l-2 group ${
                     isActive
                       ? 'bg-white shadow-sm text-emerald-800'
                       : 'text-slate-500 hover:bg-slate-200/50 hover:text-slate-900'
                   }`}
                   style={isActive ? {
                     borderLeftColor: '#10b981',
                   } : {
                     borderLeftColor: 'transparent',
                   }}
                 >
                   <span className={`shrink-0 transition-transform duration-200 ${isActive ? 'opacity-100' : 'opacity-40 group-hover:scale-105'}`}>
                     <Icon size={15} strokeWidth={1.5} />
                   </span>
                   <div className="min-w-0">
                     <div className={`text-[12px] leading-none tracking-[0.01em] ${isActive ? 'font-semibold text-emerald-800' : 'font-medium text-slate-700'}`}>
                       {item.label}
                     </div>
                     <div className="text-[9.5px] mt-0.5 leading-none text-slate-500">{item.sub}</div>
                   </div>
                   {item.id === 'live' && (
                     <div className="ml-auto shrink-0">
                       <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                     </div>
                   )}
                 </button>
               )
             })}
           </div>
         </nav>
 
         {/* ── Divider + Settings ── */}
         <div style={{ borderTop: '1px solid #f1f5f9' }}>
           <button
             id="sidebar-settings-btn"
             onClick={() => setSettingsOpen(true)}
             className="flex items-center gap-2 w-full py-2.5 px-3.5 border-l-2 rounded-lg transition-all duration-200"
             style={{
               borderBottom: '1px solid #f1f5f9',
               borderLeftColor: settingsOpen ? '#64748b' : 'transparent',
               color: settingsOpen ? '#0f172a' : '#64748b',
               background: settingsOpen ? '#f1f5f9' : 'transparent',
               boxShadow: settingsOpen ? 'var(--shadow-sm)' : 'none',
               fontWeight: settingsOpen ? 600 : 500,
             }}
             onMouseEnter={e => { if (!settingsOpen) { e.currentTarget.style.background = '#f8fafc'; e.currentTarget.style.color = '#0f172a' } }}
             onMouseLeave={e => { if (!settingsOpen) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#64748b' } }}
           >
             <Settings
               size={13}
               strokeWidth={1.5}
               className={`transition-all duration-200 ${settingsOpen ? 'rotate-45' : ''}`}
               style={{ opacity: settingsOpen ? 1 : 0.5 }}
             />
             <span className="text-[11px]">Settings</span>
             {settingsOpen && (
               <span className="ml-auto w-1.5 h-1.5 rounded-full bg-slate-500" />
             )}
           </button>
 
           {/* ── Operator badge + clock ── */}
           <div className="p-3">
             <div className="bg-white/90 border border-slate-200 shadow-inner rounded-xl p-3 flex items-center justify-between">
               <div className="flex items-center gap-2">
                 <div
                   className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0 tracking-[0.03em]"
                   style={{ background: '#f1f5f9', border: '1px solid #e2e8f0', color: '#475569' }}
                 >
                   OP
                 </div>
                 <div>
                   <div className="text-[11px] font-semibold leading-none text-slate-800">Ops Center</div>
                   <div className="text-[9px] mt-0.5 flex items-center gap-1 text-emerald-600">
                     <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                     Online
                   </div>
                 </div>
               </div>
               <div className="mono text-[9px] text-slate-500 tracking-[0.04em]">{time}</div>
             </div>
           </div>
         </div>
 
       </aside>

      {/* Modal — rendered outside <aside> to avoid clipping */}
      {settingsOpen && <SettingsModal onClose={() => setSettingsOpen(false)} />}
    </>
  )
}
