import { useState, useEffect } from 'react'

export default function useFleetSSE(camionId) {
  const [telemetry, setTelemetry] = useState(null)
  const [alerts, setAlerts] = useState([])
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!camionId) return

    setLoading(true)
    setError(null)

    const eventSource = new EventSource(`/api/v2/telemetry/stream/${camionId}`)

    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data)
        if (data.error) {
          setError(data.error)
        } else {
          if (data.telemetry) setTelemetry(data.telemetry)
          if (data.alerts) setAlerts(data.alerts)
        }
        setLoading(false)
      } catch (err) {
        console.error('Error parsing SSE data:', err)
        setError(err.message)
      }
    }

    eventSource.onerror = (err) => {
      console.error('EventSource failed:', err)
      setError('Connection to real-time stream lost.')
      setLoading(false)
      eventSource.close()
    }

    return () => {
      eventSource.close()
    }
  }, [camionId])

  return { telemetry, alerts, error, loading }
}
