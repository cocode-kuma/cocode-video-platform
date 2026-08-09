import type { CSSProperties } from 'react'
import { strArr, toCss, pickStyle, pickNum } from '../utils'
import { VideoIcon } from './SvgIcon'

interface ColData {
  title?: string
  items?: string[]
}

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

function Column({ data, color, style }: { data: ColData; color: string; style: Record<string, unknown> }) {
  const items = strArr(data.items)
  const cardBg = pickStyle(style, 'cardBackground', 'card-background') || 'rgba(255,255,255,0.06)'
  const cardRadius = pickNum(style, 'cardBorderRadius', 'card-border-radius') || 16
  const cardPadding = pickNum(style, 'cardPadding', 'card-padding') || 28
  const fontSize = pickNum(style, 'fontSize', 'font-size') || 20
  const titleSize = pickNum(style, 'titleFontSize', 'title-font-size') || 26
  return (
    <div
      style={{
        flex: 1,
        background: cardBg,
        borderRadius: cardRadius,
        padding: cardPadding,
        borderTop: `4px solid ${color}`,
      }}
    >
      {data.title ? <div style={{ fontSize: titleSize, fontWeight: 700, marginBottom: 20, color }}>{data.title}</div> : null}
      <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {items.map((item, i) => (
          <li key={i} style={{ marginBottom: 12, fontSize, lineHeight: 1.4, opacity: 0.9, display: 'flex', gap: 10, alignItems: 'flex-start' }}>
            <VideoIcon name="check" label={item} size={Math.max(15, fontSize * 0.75)} color={color} style={{ marginTop: fontSize * 0.18 }} />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function TwoColumn({ props, style, animStyle }: Props) {
  const left = (props.left || {}) as ColData
  const right = (props.right || {}) as ColData
  const css = { ...toCss(style), ...animStyle } as CSSProperties
  const leftColor = pickStyle(style, 'leftColor', 'left-color') || '#6366f1'
  const rightColor = pickStyle(style, 'rightColor', 'right-color') || '#f472b6'
  const gap = pickNum(style, 'gap') || 24
  return (
    <div style={{ ...css, display: 'flex', gap, height: '100%' }}>
      <Column data={left} color={leftColor} style={style} />
      <Column data={right} color={rightColor} style={style} />
    </div>
  )
}
