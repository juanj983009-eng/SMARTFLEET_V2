import React from 'react'

export default function ScoreRing({ score, size = 48 }) {
  const r = (size - 6) / 2
  const circ = 2 * Math.PI * r
  const fill = (score / 100) * circ
  const color = score >= 80 ? 'var(--status-green)' : score >= 60 ? 'var(--status-amber)' : 'var(--status-red)'

  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--bg-elevated)" strokeWidth="5" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeDasharray={`${fill} ${circ}`}
          strokeLinecap="round"
        />
      </svg>
      <div
        className={`absolute inset-0 flex items-center justify-center font-extrabold mono leading-none ${
          size > 60 ? 'text-[18px]' : 'text-[11px]'
        }`}
        style={{ color }}
      >
        {score}
      </div>
    </div>
  )
}
