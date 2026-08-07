import type { CSSProperties } from 'react'
import { toCss, pickStyle, pickNum } from '../utils'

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
  const color = pickStyle(style, 'color') || '#fff'
  const cardBg = pickStyle(style, 'cardBackground', 'card-background') || 'rgba(255,255,255,0.08)'
  const cardRadius = pickNum(style, 'cardBorderRadius', 'card-border-radius') || 16
  const cardPadding = pickNum(style, 'cardPadding', 'card-padding') || 24
  const cardBorder = pickStyle(style, 'cardBorder', 'card-border') || '1px solid rgba(255,255,255,0.1)'
  const css = { ...toCss(style), ...animStyle } as CSSProperties
  return (
    <div style={{ ...css, display: 'flex', gap: 20, height: '100%', alignItems: 'stretch', color }}>
      {cards.map((c, i) => (
        <div
          key={i}
          style={{
            flex: 1,
            background: cardBg,
            borderRadius: cardRadius,
            padding: cardPadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            border: cardBorder,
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
