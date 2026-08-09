import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'
import { VideoIcon } from './SvgIcon'

/**
 * Callout - 高亮提示框
 * props:
 *   icon: SVG 图标名称
 *   text: 提示文字
 *   variant: 风格 info|warning|success|tip（影响颜色）
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

const VARIANTS: Record<string, { bg: string; border: string; icon: string }> = {
  info: { bg: '#6366f115', border: '#6366f1', icon: 'lightbulb' },
  warning: { bg: '#f59e0b15', border: '#f59e0b', icon: 'alert' },
  success: { bg: '#10b98115', border: '#10b981', icon: 'check' },
  tip: { bg: '#06b6d415', border: '#06b6d4', icon: 'message' },
}

export function Callout({ props, style, animStyle }: Props) {
  const variant = VARIANTS[str(props.variant) || 'info'] || VARIANTS.info
  const icon = str(props.icon) || variant.icon
  const text = str(props.text || '')
  const color = pickStyle(style, 'color') || '#fff'
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    alignItems: 'flex-start',
    gap: 14,
    padding: '18px 22px',
    background: variant.bg,
    borderRadius: pickNum(style, 'borderRadius', 'border-radius') || 12,
    borderLeft: `4px solid ${variant.border}`,
  } as CSSProperties

  return (
    <div style={css}>
      <VideoIcon name={icon} label={text} size={24} color={variant.border} />
      <div style={{
        fontSize: pickNum(style, 'fontSize', 'font-size') || 18,
        color,
        lineHeight: 1.6,
        opacity: 0.9,
      }}>{text}</div>
    </div>
  )
}
