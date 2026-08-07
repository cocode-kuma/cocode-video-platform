import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'

/**
 * NumberedList - 有序列表（带序号圆圈）
 * props:
 *   items: string[] | [{ text, highlight? }]
 *   startNum: 起始序号（默认 1）
 *   accentColor: 序号颜色
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function NumberedList({ props, style, animStyle }: Props) {
  const rawItems = (props.items as (string | { text: string; highlight?: boolean })[]) || []
  const startNum = Number(props.startNum) || 1
  const accent = str(props.accentColor || '#6366f1')
  const color = pickStyle(style, 'color') || '#fff'
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    padding: 16,
  } as CSSProperties

  return (
    <div style={css}>
      {rawItems.map((item, i) => {
        const text = typeof item === 'string' ? item : item.text
        const highlight = typeof item === 'object' && item.highlight
        return (
          <div key={i} style={{
            display: 'flex',
            alignItems: 'flex-start',
            gap: 14,
          }}>
            <div style={{
              width: 32,
              height: 32,
              borderRadius: '50%',
              background: highlight ? accent : 'rgba(255,255,255,0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 15,
              fontWeight: 700,
              color: highlight ? '#fff' : color,
              flexShrink: 0,
            }}>{startNum + i}</div>
            <div style={{
              fontSize: pickNum(style, 'fontSize', 'font-size') || 20,
              color,
              lineHeight: 1.5,
              paddingTop: 3,
              opacity: highlight ? 1 : 0.85,
              fontWeight: highlight ? 600 : 400,
            }}>{text}</div>
          </div>
        )
      })}
    </div>
  )
}
