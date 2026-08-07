import type { CSSProperties } from 'react'
import { num, str, toCss } from '../utils'

interface Card {
  title?: string
  desc?: string
  icon?: string
}

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function CardGrid({ props, style, animStyle }: Props) {
  const cards = (Array.isArray(props.cards) ? props.cards : []) as Card[]
  const cols = Math.max(2, Math.min(4, num(props.columns, 3)))
  const css = { ...toCss(style), ...animStyle, color: (style.color as string) || '#fff' } as CSSProperties

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', height: '100%' }}>
      {props.title ? <div style={{ fontSize: 28, fontWeight: 600, marginBottom: 18 }}>{str(props.title)}</div> : null}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gap: 18,
        }}
      >
        {cards.map((c, i) => (
          <div
            key={i}
            style={{
              background: 'rgba(255,255,255,0.07)',
              borderRadius: 16,
              padding: 22,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              border: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            {c.icon ? <div style={{ fontSize: 34, marginBottom: 10 }}>{str(c.icon)}</div> : null}
            {c.title ? <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 6 }}>{str(c.title)}</div> : null}
            {c.desc ? <div style={{ fontSize: 15, opacity: 0.72, lineHeight: 1.4 }}>{str(c.desc)}</div> : null}
          </div>
        ))}
      </div>
    </div>
  )
}
