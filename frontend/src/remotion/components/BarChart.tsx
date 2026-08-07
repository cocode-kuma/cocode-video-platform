import type { CSSProperties } from 'react'
import { num, str, strArr, toCss, pickStyle, pickNum } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function BarChart({ props, style, animStyle }: Props) {
  const labels = strArr(props.labels)
  const values = Array.isArray(props.values) ? props.values.map((v) => num(v)) : []
  const max = Math.max(...values, 1)
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#6366f1'
  const color = pickStyle(style, 'color') || '#fff'
  const titleSize = pickNum(style, 'titleFontSize', 'title-font-size') || 28
  const barRadius = pickStyle(style, 'barBorderRadius', 'bar-border-radius') || '6px 6px 0 0'
  const css = { ...toCss(style), ...animStyle, color } as CSSProperties

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', height: '100%' }}>
      {props.title ? <div style={{ fontSize: titleSize, fontWeight: 600, marginBottom: 20 }}>{str(props.title)}</div> : null}
      <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', gap: 16, paddingBottom: 32 }}>
        {labels.map((label, i) => {
          const h = (values[i] / max) * 100
          return (
            <div key={i} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%' }}>
              <div style={{ flex: 1, display: 'flex', alignItems: 'flex-end', width: '100%' }}>
                <div
                  style={{
                    width: '100%',
                    height: `${h}%`,
                    background: accent,
                    borderRadius: barRadius,
                    minHeight: 4,
                  }}
                />
              </div>
              <div style={{ fontSize: 14, marginTop: 8, opacity: 0.8, textAlign: 'center' }}>{label}</div>
              {props.unit ? (
                <div style={{ fontSize: 12, opacity: 0.5 }}>{values[i]}</div>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
