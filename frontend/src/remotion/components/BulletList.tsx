import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'
import { VideoIcon } from './SvgIcon'

type BulletItem = string | { text?: string; icon?: string }

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function BulletList({ props, style, animStyle }: Props) {
  const items = (Array.isArray(props.items) ? props.items : []) as BulletItem[]
  const color = pickStyle(style, 'color') || '#fff'
  const fontSize = pickNum(style, 'fontSize', 'font-size') || 20
  const lineHeight = pickNum(style, 'lineHeight', 'line-height') || 1.4
  const gap = pickNum(style, 'itemGap', 'item-gap') || 10
  const defaultIcon = pickStyle(style, 'icon') || str(props.icon) || 'check'
  const css = { ...toCss(style), ...animStyle } as CSSProperties
  return (
    <ul style={{ ...css, margin: 0, padding: '0 0 0 1.2em', listStyle: 'none', color }}>
      {items.map((item, i) => {
        const text = typeof item === 'string' ? item : str(item.text)
        const icon = typeof item === 'string' ? defaultIcon : item.icon || defaultIcon
        return <li key={i} style={{ marginBottom: gap, lineHeight, fontSize, display: 'flex', alignItems: 'flex-start', gap: 10 }}>
          <VideoIcon name={icon} label={text} size={Math.max(16, fontSize * 0.82)} color={color} style={{ marginTop: fontSize * 0.15, opacity: 0.65 }} />
          <span>{text}</span>
        </li>
      })}
    </ul>
  )
}
