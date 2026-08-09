import type { CSSProperties } from 'react'
import { useCurrentFrame, useVideoConfig, interpolate } from 'remotion'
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

/** 轮播卡片：每张停留约 2.5 秒自动切换，带滑动过渡。 */
export function CarouselCards({ props, style, animStyle }: Props) {
  const cards = (Array.isArray(props.cards) ? props.cards : []) as Card[]
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const color = pickStyle(style, 'color') || '#fff'
  const cardBg = pickStyle(style, 'cardBackground', 'card-background') || 'rgba(255,255,255,0.08)'
  const cardRadius = pickNum(style, 'cardBorderRadius', 'card-border-radius') || 20
  const cardPadding = pickNum(style, 'cardPadding', 'card-padding') || 36
  const cardBorder = pickStyle(style, 'cardBorder', 'card-border') || '1px solid rgba(255,255,255,0.12)'
  const css = { ...toCss(style), ...animStyle, color } as CSSProperties
  if (cards.length === 0) return <div style={css} />

  const interval = Math.round(fps * 2.5)
  const idx = Math.floor(frame / interval) % cards.length
  const local = frame % interval
  const slide = interpolate(local, [0, Math.round(fps * 0.3), interval - Math.round(fps * 0.3), interval], [1, 1, 0, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  })
  const card = cards[idx]

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div
        key={idx}
        style={{
          background: cardBg,
          borderRadius: cardRadius,
          padding: cardPadding,
          border: cardBorder,
          opacity: slide,
          transform: `translateX(${(1 - slide) * 40}px)`,
        }}
      >
        <VideoIcon name={card.icon} label={card.title} size={54} color={pickStyle(style, 'accentColor', 'accent-color') || '#8b5cf6'} style={{ marginBottom: 18 }} />
        {card.title ? <div style={{ fontSize: 30, fontWeight: 700, marginBottom: 12 }}>{str(card.title)}</div> : null}
        {card.desc ? <div style={{ fontSize: 20, opacity: 0.8, lineHeight: 1.5 }}>{str(card.desc)}</div> : null}
      </div>
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 24 }}>
        {cards.map((_, i) => (
          <span
            key={i}
            style={{
              width: i === idx ? 24 : 8,
              height: 8,
              borderRadius: 4,
              background: i === idx ? '#fff' : 'rgba(255,255,255,0.3)',
              transition: 'width 0.2s',
            }}
          />
        ))}
      </div>
    </div>
  )
}
