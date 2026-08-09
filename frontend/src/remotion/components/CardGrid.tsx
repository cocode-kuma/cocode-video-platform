import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'
import { VideoIcon } from './SvgIcon'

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
  const cols = cards.length <= 1 ? 1 : cards.length === 2 || cards.length === 4 ? 2 : 3
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#6366f1'
  const color = pickStyle(style, 'color') || '#fff'
  const cardBg = pickStyle(style, 'cardBackground', 'card-background') || 'rgba(255,255,255,0.07)'
  const cardRadius = pickNum(style, 'cardBorderRadius', 'card-border-radius') || 16
  const cardPadding = pickNum(style, 'cardPadding', 'card-padding') || 22
  const cardBorder = pickStyle(style, 'cardBorder', 'card-border') || '1px solid rgba(255,255,255,0.1)'
  const titleSize = pickNum(style, 'titleFontSize', 'title-font-size') || 28
  const css = { ...toCss(style), ...animStyle, color } as CSSProperties

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', height: '100%' }}>
      {props.title ? <div style={{ fontSize: titleSize, fontWeight: 600, marginBottom: 18 }}>{str(props.title)}</div> : null}
      <div
        style={{
          flex: 1,
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: 18,
        }}
      >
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
              borderTop: `3px solid ${accent}`,
              minWidth: 0,
              ...(cards.length === 1 ? { width: '72%', justifySelf: 'center' } : {}),
            }}
          >
            <VideoIcon name={c.icon} label={c.title} size={34} color={accent} style={{ marginBottom: 12 }} />
            {c.title ? <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 6 }}>{str(c.title)}</div> : null}
            {c.desc ? <div style={{ fontSize: 15, opacity: 0.72, lineHeight: 1.4 }}>{str(c.desc)}</div> : null}
          </div>
        ))}
      </div>
    </div>
  )
}
