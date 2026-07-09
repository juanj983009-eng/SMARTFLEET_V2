import React, { useState } from 'react'
import { SettingsProvider } from './context/SettingsContext'
import Sidebar from './components/Sidebar'
import LiveMonitoring from './features/LiveMonitoring'
import Telemetry from './features/Telemetry'
import DriverBehavior from './features/DriverBehavior'
import ForensicAudit from './features/ForensicAudit'
import { VEHICLES } from './data/fleet'

export default function App() {
  const [view, setView] = useState('live')
  const [vehicles, setVehicles] = useState(VEHICLES)
  const [activeIncidentId, setActiveIncidentId] = useState(null)

  return (
    <SettingsProvider>
      <div className="flex h-screen bg-[var(--bg-base)] overflow-hidden">
        <Sidebar active={view} onNav={setView} vehicles={vehicles} />
        <div className="flex-1 overflow-hidden flex flex-col">
          <div key={view} className="flex-1 overflow-hidden flex flex-col animate-fade-in">
            {view === 'live'      && (
              <LiveMonitoring
                vehicles={vehicles}
                setVehicles={setVehicles}
                onNavigate={(viewName, incidentId) => {
                  setActiveIncidentId(incidentId)
                  setView(viewName)
                }}
              />
            )}
            {view === 'telemetry' && <Telemetry />}
            {view === 'drivers'   && <DriverBehavior />}
            {view === 'forensic'  && (
              <ForensicAudit
                initialIncidentId={activeIncidentId}
                setInitialIncidentId={setActiveIncidentId}
              />
            )}
          </div>
        </div>
      </div>
    </SettingsProvider>
  )
}
