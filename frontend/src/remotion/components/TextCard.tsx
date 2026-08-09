import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'
import { VideoIcon } from './SvgIcon'

/**
 * TextCard - 文字卡片（标题 + 正文 + 图标）
 * props:
 *   icon: SVG 图标名称
 *   title: 卡片标题
 *   body: 正文内容
 *   borderColor: 左侧边框颜色
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function TextCard({ props, style, animStyle }: Props) {
  const icon = str(props.icon || '')
  const title = str(props.title || '')
  const body = str(props.body || '')
  const borderColor = pickStyle(style, 'borderColor', 'border-color') || str(props.borderColor || '#6366f1')
  const color = pickStyle(style, 'color') || '#fff'
  const bg = pickStyle(style, 'background') || 'rgba(255,255,255,0.06)'
  const radius = pickNum(style, 'borderRadius', 'border-radius') || 16
  const titleSize = pickNum(style, 'titleFontSize', 'title-font-size') || 24
  const bodySize = pickNum(style, 'bodyFontSize', 'body-font-size') || 18
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexDirection: 'column',
    gap: 12,
    padding: '24px 28px',
    background: bg,
    borderRadius: radius,
    borderLeft: `4px solid ${borderColor}`,
    backdropFilter: 'blur(10px)',
  } as CSSProperties

  return (
    <div style={css}>
      {(icon || title) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {icon && <VideoIcon name={icon} label={title} size={28} color={borderColor} />}
          {title && (
            <div style={{ fontSize: titleSize, fontWeight: 700, color }}>
              {title}
            </div>
          )}
        </div>
      )}
      {body && (
        <div style={{ fontSize: bodySize, color, opacity: 0.85, lineHeight: 1.6 }}>
          {body}
        </div>
      )}
    </div>
  )
}
