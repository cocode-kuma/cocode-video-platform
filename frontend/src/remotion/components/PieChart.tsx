import type { CSSProperties } from 'react'
import { num, str, toCss, pickStyle } from '../utils'
import { PALETTE } from './LineChart'

interface Segment {
  label?: string
  value?: number
  color?: string
}

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const a = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
}

function arcPath(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polar(cx, cy, r, endAngle)
  const end = polar(cx, cy, r, startAngle)
  const largeArc = endAngle - startAngle <= 180 ? 0 : 1
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`
}

export function PieChart({ props, style, animStyle }: Props) {
  const segments = (Array.isArray(props.segments) ? props.segments : []) as Segment[]
  const color = pickStyle(style, 'color') || '#fff'
  const css = { ...toCss(style), ...animStyle, color } as CSSProperties
  const total = segments.reduce((a, s) => a + num(s.value, 0), 0) || 1
  let angle = 0
  const slices = segments.map((s, i) => {
    const frac = num(s.value, 0) / total
    const start = angle
    const end = angle + frac * 360
    angle = end
    return { d: arcPath(50, 50, 40, start, end), color: s.color || PALETTE[i % PALETTE.length], label: s.label, frac }
  })

  return (
    <div style={{ ...css, display: 'flex', alignItems: 'center', gap: 24, height: '100%' }}>
      <svg viewBox="0 0 100 100" width="55%" height="100%" style={{ flex: '0 0 55%' }}>
        {slices.map((s, i) => (
          <path key={i} d={s.d} fill={s.color} stroke="rgba(0,0,0,0.25)" strokeWidth="0.4" />
        ))}
      </svg>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {slices.map((s, i) => (
          <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 16 }}>
            <span style={{ width: 14, height: 14, borderRadius: 3, background: s.color, flex: '0 0 14px' }} />
            <span style={{ flex: 1 }}>{str(s.label)}</span>
            <span style={{ opacity: 0.7 }}>{Math.round(s.frac * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  )
}
