import React, { createContext, useContext, useState } from 'react'

const SettingsContext = createContext(null)

export function SettingsProvider({ children }) {
  const [simSpeed, setSimSpeed]               = useState(3)       // seconds between SSE ticks
  const [maxSpeedThreshold, setMaxSpeedThreshold] = useState(70)  // km/h warning threshold
  const [roundDecimals, setRoundDecimals]     = useState(true)    // clean up floaty decimals

  return (
    <SettingsContext.Provider value={{
      simSpeed, setSimSpeed,
      maxSpeedThreshold, setMaxSpeedThreshold,
      roundDecimals, setRoundDecimals,
    }}>
      {children}
    </SettingsContext.Provider>
  )
}

// Convenience hook
export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>')
  return ctx
}
