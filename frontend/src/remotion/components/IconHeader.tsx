import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'
import { VideoIcon } from './SvgIcon'

/**
 * IconHeader - 图标 + 标题 章节头
 * props:
 *   icon: SVG 图标名称
 *   title: 标题文字
 *   subtitle: 副标题
 *   accentColor: 强调色（图标和装饰线）
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function IconHeader({ props, style, animStyle }: Props) {
  const icon = str(props.icon || 'pin')
  const title = str(props.title || '')
  const subtitle = str(props.subtitle || '')
  const accentColor = pickStyle(style, 'accentColor', 'accent-color') || str(props.accentColor || '#6366f1')
  const color = pickStyle(style, 'color') || '#fff'
  const iconSize = pickNum(style, 'iconFontSize', 'icon-font-size') || 36
  const titleSize = pickNum(style, 'fontSize', 'font-size') || 32
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    padding: '16px 24px',
    borderLeft: `4px solid ${accentColor}`,
  } as CSSProperties

  return (
    <div style={css}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <VideoIcon name={icon} label={title} size={iconSize} color={accentColor} style={{ filter: `drop-shadow(0 0 8px ${accentColor}60)` }} />
        <span style={{
          fontSize: titleSize,
          fontWeight: 800,
          color,
          letterSpacing: '-0.01em',
        }}>{title}</span>
      </div>
      {subtitle && (
        <div style={{ fontSize: 18, color, opacity: 0.6, paddingLeft: 50 }}>
          {subtitle}
        </div>
      )}
    </div>
  )
}
