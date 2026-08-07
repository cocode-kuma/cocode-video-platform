import type { CSSProperties } from 'react'
import { strArr, toCss, pickStyle, pickNum } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function BulletList({ props, style, animStyle }: Props) {
  const items = strArr(props.items)
  const color = pickStyle(style, 'color') || '#fff'
  const fontSize = pickNum(style, 'fontSize', 'font-size') || 20
  const lineHeight = pickNum(style, 'lineHeight', 'line-height') || 1.4
  const gap = pickNum(style, 'itemGap', 'item-gap') || 10
  const icon = pickStyle(style, 'icon') || '•'
  const css = { ...toCss(style), ...animStyle } as CSSProperties
  return (
    <ul style={{ ...css, margin: 0, padding: '0 0 0 1.2em', listStyle: 'none', color }}>
      {items.map((item, i) => (
        <li key={i} style={{ marginBottom: gap, lineHeight, fontSize }}>
          <span style={{ marginRight: 8, opacity: 0.6 }}>{icon}</span>
          {item}
        </li>
      ))}
    </ul>
  )
}
