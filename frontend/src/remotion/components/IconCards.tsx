import type { CSSProperties } from 'react'
import { toCss, pickStyle, pickNum } from '../utils'
import { VideoIcon } from './SvgIcon'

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
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#6366f1'
  const css = { ...toCss(style), ...animStyle } as CSSProperties
  const cols = cards.length <= 1 ? 1 : cards.length === 2 || cards.length === 4 ? 2 : 3
  return (
    <div style={{ ...css, display: 'grid', gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gap: 18, height: '100%', color }}>
      {cards.map((c, i) => (
        <div
          key={i}
          style={{
            background: cardBg,
            borderRadius: cardRadius,
            padding: cardPadding,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            border: cardBorder,
            minWidth: 0,
            ...(cards.length === 1 ? { width: '72%', justifySelf: 'center' } : {}),
          }}
        >
          <VideoIcon name={c.icon} label={c.title} size={38} color={accent} style={{ marginBottom: 14 }} />
          {c.title ? <div style={{ fontSize: 24, fontWeight: 600, marginBottom: 8 }}>{c.title}</div> : null}
          {c.desc ? <div style={{ fontSize: 16, opacity: 0.75, lineHeight: 1.4 }}>{c.desc}</div> : null}
        </div>
      ))}
    </div>
  )
}
