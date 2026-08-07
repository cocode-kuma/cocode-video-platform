import type { CSSProperties } from 'react'
import { num, str, strArr, toCss, pickStyle, pickNum } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

const PALETTE = ['#6366f1', '#38bdf8', '#f472b6', '#34d399', '#fbbf24', '#f87171']

export function LineChart({ props, style, animStyle }: Props) {
  const labels = strArr(props.labels)
  const raw = Array.isArray(props.values) ? props.values : []
  const values = raw.map((v) => num(v))
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#6366f1'
  const color = pickStyle(style, 'color') || '#fff'
  const lineWidth = pickNum(style, 'lineWidth', 'line-width') || 1.2
  const css = { ...toCss(style), ...animStyle, color } as CSSProperties

  const n = values.length
  const max = Math.max(...values, 1)
  const min = Math.min(...values, 0)
  const range = max - min || 1
  const pts = values.map((v, i) => {
    const x = n === 1 ? 50 : (i / (n - 1)) * 100
    const y = 92 - ((v - min) / range) * 80
    return { x, y }
  })
  const line = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')
  const area = `${line} L 100 92 L 0 92 Z`
  const gridColor = 'rgba(255,255,255,0.08)'

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', height: '100%' }}>
      {props.title ? <div style={{ fontSize: 28, fontWeight: 600, marginBottom: 16 }}>{str(props.title)}</div> : null}
      <div style={{ flex: 1, position: 'relative' }}>
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" width="100%" height="100%">
          {[20, 40, 60, 80].map((y) => (
            <line key={y} x1="0" y1={y} x2="100" y2={y} stroke={gridColor} strokeWidth="0.4" />
          ))}
          <defs>
            <linearGradient id="lc-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#lc-fill)" />
          <path d={line} fill="none" stroke={accent} strokeWidth={lineWidth} strokeLinejoin="round" strokeLinecap="round" />
          {pts.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="1.4" fill={accent} />
          ))}
        </svg>
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8, opacity: 0.7, fontSize: 13 }}>
        {labels.map((l, i) => (
          <span key={i}>{l}</span>
        ))}
      </div>
    </div>
  )
}

export { PALETTE }
