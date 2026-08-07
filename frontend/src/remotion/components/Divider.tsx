import type { CSSProperties } from 'react'
import { str, toCss } from '../utils'

/**
 * Divider - 视觉分割线
 * props:
 *   style: 样式 solid|dashed|gradient|dots
 *   color: 线条颜色
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function Divider({ props, style, animStyle }: Props) {
  const lineStyle = str(props.style) || 'gradient'
  const color = str(props.color) || '#ffffff30'
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '8px 0',
  } as CSSProperties

  if (lineStyle === 'dots') {
    return (
      <div style={css}>
        <div style={{
          display: 'flex',
          gap: 8,
          opacity: 0.5,
        }}>
          {[0, 1, 2].map(i => (
            <div key={i} style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: color,
            }} />
          ))}
        </div>
      </div>
    )
  }

  if (lineStyle === 'gradient') {
    return (
      <div style={css}>
        <div style={{
          width: '80%',
          height: 2,
          background: `linear-gradient(90deg, transparent, ${color}, transparent)`,
        }} />
      </div>
    )
  }

  return (
    <div style={css}>
      <div style={{
        width: '80%',
        height: 1,
        borderTop: `1px ${lineStyle} ${color}`,
      }} />
    </div>
  )
}
