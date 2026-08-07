import type { CSSProperties } from 'react'
import { strArr, toCss } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function BulletList({ props, style, animStyle }: Props) {
  const items = strArr(props.items)
  const css = { ...toCss(style), ...animStyle } as CSSProperties
  return (
    <ul style={{ ...css, margin: 0, padding: '0 0 0 1.2em', listStyle: 'disc' }}>
      {items.map((item, i) => (
        <li key={i} style={{ marginBottom: 10, lineHeight: 1.4 }}>
          {item}
        </li>
      ))}
    </ul>
  )
}
