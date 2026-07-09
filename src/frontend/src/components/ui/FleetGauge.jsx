import React from 'react'

export default function FleetGauge({ score }) {
  const size = 140
  const cx = size / 2
  const cy = size / 2 + 10
  const r = 52
  const startAngle = -210
  const endAngle = 30
  const totalArc = endAngle - startAngle
  const fillAngle = startAngle + (score / 100) * totalArc
  const color = score >= 80 ? 'var(--status-green)' : score >= 60 ? 'var(--status-amber)' : 'var(--status-red)'

  const toRad = (deg) => (deg * Math.PI) / 180
  const arcPath = (start, end, rr) => {
    const s = { x: cx + rr * Math.cos(toRad(start)), y: cy + rr * Math.sin(toRad(start)) }
    const e = { x: cx + rr * Math.cos(toRad(end)), y: cy + rr * Math.sin(toRad(end)) }
    const large = end - start > 180 ? 1 : 0
    return `M ${s.x} ${s.y} A ${rr} ${rr} 0 ${large} 1 ${e.x} ${e.y}`
  }

  return (
    <svg width={size} height={size - 10} viewBox={`0 0 ${size} ${size - 10}`}>
      <path d={arcPath(startAngle, endAngle, r)} fill="none" stroke="#1e1e24" strokeWidth="10" strokeLinecap="round" />
      <path d={arcPath(startAngle, fillAngle, r)} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />
      {/* Zone markers */}
      {[0, 60, 80, 100].map(v => {
        const a = startAngle + (v / 100) * totalArc
        const ix = cx + (r - 16) * Math.cos(toRad(a))
        const iy = cy + (r - 16) * Math.sin(toRad(a))
        return <circle key={v} cx={ix} cy={iy} r="1.5" fill="#3f3f46" />
      })}
      <text
        x={cx}
        y={cy + 4}
        textAnchor="middle"
        fill={color}
        fontSize="24"
        fontWeight="800"
        fontFamily="var(--font-mono)"
      >
        {score}
      </text>
      <text
        x={cx}
        y={cy + 17}
        textAnchor="middle"
        fill="#71717a"
        fontSize="8"
        className="font-sans"
      >
        FLEET AVG SCORE
      </text>
    </svg>
  )
}
