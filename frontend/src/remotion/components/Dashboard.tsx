import type { CSSProperties } from 'react'
import { str, toCss } from '../utils'

interface Metric {
  label?: string
  value?: string | number
  unit?: string
  trend?: string
}

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function Dashboard({ props, style, animStyle }: Props) {
  const metrics = (Array.isArray(props.metrics) ? props.metrics : []) as Metric[]
  const accent = (style.accentColor as string) || '#6366f1'
  const css = { ...toCss(style), ...animStyle, color: (style.color as string) || '#fff' } as CSSProperties
  const cols = metrics.length <= 2 ? metrics.length : 2

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', height: '100%' }}>
      {props.title ? <div style={{ fontSize: 28, fontWeight: 600, marginBottom: 18 }}>{str(props.title)}</div> : null}
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 18 }}>
        {metrics.map((m, i) => (
          <div
            key={i}
            style={{
              background: 'rgba(255,255,255,0.06)',
              borderRadius: 16,
              padding: 26,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              borderTop: `3px solid ${accent}`,
            }}
          >
            <div style={{ fontSize: 42, fontWeight: 800, lineHeight: 1, color: accent }}>
              {str(m.value)}
              <span style={{ fontSize: 20, opacity: 0.8, marginLeft: 4 }}>{str(m.unit)}</span>
            </div>
            {m.label ? <div style={{ fontSize: 17, opacity: 0.8, marginTop: 10 }}>{str(m.label)}</div> : null}
            {m.trend ? <div style={{ fontSize: 14, opacity: 0.6, marginTop: 6 }}>{str(m.trend)}</div> : null}
          </div>
        ))}
      </div>
    </div>
  )
}
