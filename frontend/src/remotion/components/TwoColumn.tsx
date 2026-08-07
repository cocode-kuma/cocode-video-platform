import type { CSSProperties } from 'react'
import { strArr, toCss } from '../utils'

interface ColData {
  title?: string
  items?: string[]
}

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

function Column({ data, color }: { data: ColData; color: string }) {
  const items = strArr(data.items)
  return (
    <div
      style={{
        flex: 1,
        background: 'rgba(255,255,255,0.06)',
        borderRadius: 16,
        padding: 28,
        borderTop: `4px solid ${color}`,
      }}
    >
      {data.title ? <div style={{ fontSize: 26, fontWeight: 700, marginBottom: 20, color }}>{data.title}</div> : null}
      <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {items.map((item, i) => (
          <li key={i} style={{ marginBottom: 12, fontSize: 20, lineHeight: 1.4, opacity: 0.9 }}>
            • {item}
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
  const leftColor = (style.leftColor as string) || '#6366f1'
  const rightColor = (style.rightColor as string) || '#f472b6'
  return (
    <div style={{ ...css, display: 'flex', gap: 24, height: '100%' }}>
      <Column data={left} color={leftColor} />
      <Column data={right} color={rightColor} />
    </div>
  )
}
