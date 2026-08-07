import type { CSSProperties } from 'react'
import { num, str, toCss, pickStyle } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function ProgressBar({ props, style, animStyle }: Props) {
  const value = Math.max(0, Math.min(100, num(props.value, 50)))
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#6366f1'
  const color = pickStyle(style, 'color') || '#fff'
  const barHeight = pickStyle(style, 'barHeight', 'bar-height') || '18px'
  const css = { ...toCss(style), ...animStyle, color } as CSSProperties
  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      {props.label ? (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 20, marginBottom: 14, opacity: 0.9 }}>
          <span>{str(props.label)}</span>
          <span style={{ fontWeight: 700, color: accent }}>{value}{str(props.unit, '%')}</span>
        </div>
      ) : null}
      <div style={{ height: barHeight, borderRadius: 9, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
        <div
          style={{
            width: `${value}%`,
            height: '100%',
            borderRadius: 9,
            background: `linear-gradient(90deg, ${accent}, ${accent}cc)`,
          }}
        />
      </div>
    </div>
  )
}
