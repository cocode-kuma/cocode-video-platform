import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'

/**
 * TagCloud - 标签云/关键词集合
 * props:
 *   tags: string[]
 *   accentColor: 标签背景色
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function TagCloud({ props, style, animStyle }: Props) {
  const tags = (props.tags as string[]) || []
  const accent = pickStyle(style, 'accentColor', 'accent-color') || str(props.accentColor || '#6366f1')
  const color = pickStyle(style, 'color') || '#fff'
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexWrap: 'wrap',
    gap: 10,
    padding: 16,
    justifyContent: 'center',
  } as CSSProperties

  const sizes = [16, 18, 20, 22, 24]
  const opacities = [0.7, 0.8, 0.85, 0.9, 1]

  return (
    <div style={css}>
      {tags.map((tag, i) => (
        <span key={i} style={{
          fontSize: sizes[i % sizes.length],
          fontWeight: 600,
          color,
          opacity: opacities[i % opacities.length],
          padding: '8px 18px',
          borderRadius: 20,
          background: `${accent}20`,
          border: `1px solid ${accent}30`,
          whiteSpace: 'nowrap',
        }}>{tag}</span>
      ))}
    </div>
  )
}
