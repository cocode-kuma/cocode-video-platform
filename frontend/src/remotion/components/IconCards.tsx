import type { CSSProperties } from 'react'
import { toCss } from '../utils'

interface Card {
  icon?: string
  title?: string
  desc?: string
}

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function IconCards({ props, style, animStyle }: Props) {
  const cards = (Array.isArray(props.cards) ? props.cards : []) as Card[]
  const css = { ...toCss(style), ...animStyle } as CSSProperties
  return (
    <div style={{ ...css, display: 'flex', gap: 20, height: '100%', alignItems: 'stretch' }}>
      {cards.map((c, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            background: 'rgba(255,255,255,0.08)',
            borderRadius: 16,
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            border: '1px solid rgba(255,255,255,0.1)',
          }}
        >
          {c.icon ? <div style={{ fontSize: 40, marginBottom: 12 }}>{c.icon}</div> : null}
          {c.title ? <div style={{ fontSize: 24, fontWeight: 600, marginBottom: 8 }}>{c.title}</div> : null}
          {c.desc ? <div style={{ fontSize: 16, opacity: 0.75, lineHeight: 1.4 }}>{c.desc}</div> : null}
        </div>
      ))}
    </div>
  )
}
