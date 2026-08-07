import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'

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
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#6366f1'
  const color = pickStyle(style, 'color') || '#fff'
  const cardBg = pickStyle(style, 'cardBackground', 'card-background') || 'rgba(255,255,255,0.06)'
  const cardRadius = pickNum(style, 'cardBorderRadius', 'card-border-radius') || 16
  const cardPadding = pickNum(style, 'cardPadding', 'card-padding') || 26
  const titleSize = pickNum(style, 'titleFontSize', 'title-font-size') || 28
  const valueSize = pickNum(style, 'valueFontSize', 'value-font-size') || 42
  const css = { ...toCss(style), ...animStyle, color } as CSSProperties
  const cols = metrics.length <= 2 ? metrics.length : 2

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', height: '100%' }}>
      {props.title ? <div style={{ fontSize: titleSize, fontWeight: 600, marginBottom: 18 }}>{str(props.title)}</div> : null}
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 18 }}>
        {metrics.map((m, i) => (
          <div
            key={i}
            style={{
              background: cardBg,
              borderRadius: cardRadius,
              padding: cardPadding,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              borderTop: `3px solid ${accent}`,
            }}
          >
            <div style={{ fontSize: valueSize, fontWeight: 800, lineHeight: 1, color: accent }}>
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
