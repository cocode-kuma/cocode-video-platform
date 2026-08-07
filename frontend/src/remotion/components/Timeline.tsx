import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'

interface TimelineItem {
  time?: string
  text?: string
}

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function Timeline({ props, style, animStyle }: Props) {
  const items = (Array.isArray(props.items) ? props.items : []) as TimelineItem[]
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#38bdf8'
  const color = pickStyle(style, 'color') || '#fff'
  const fontSize = pickNum(style, 'fontSize', 'font-size') || 20
  const titleSize = pickNum(style, 'titleFontSize', 'title-font-size') || 28
  const lineWidth = pickNum(style, 'lineWidth', 'line-width') || 2
  const dotSize = pickNum(style, 'dotSize', 'dot-size') || 16
  const css = { ...toCss(style), ...animStyle, color } as CSSProperties

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {props.title ? <div style={{ fontSize: titleSize, fontWeight: 600, marginBottom: 20 }}>{str(props.title)}</div> : null}
      <div style={{ flex: 1, position: 'relative', paddingLeft: 28 }}>
        <div style={{ position: 'absolute', left: 9, top: 6, bottom: 6, width: lineWidth, background: 'rgba(255,255,255,0.15)' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 22, justifyContent: 'space-around', height: '100%' }}>
          {items.map((it, i) => (
            <div key={i} style={{ position: 'relative' }}>
              <span
                style={{
                  position: 'absolute',
                  left: -28,
                  top: 6,
                  width: dotSize,
                  height: dotSize,
                  borderRadius: '50%',
                  background: accent,
                  boxShadow: `0 0 0 4px rgba(255,255,255,0.08)`,
                }}
              />
              {it.time ? <div style={{ fontSize: 16, color: accent, fontWeight: 700, marginBottom: 4 }}>{str(it.time)}</div> : null}
              <div style={{ fontSize, lineHeight: 1.4, opacity: 0.92 }}>{str(it.text)}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
