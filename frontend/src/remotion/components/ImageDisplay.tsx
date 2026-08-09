import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'
import { VideoIcon } from './SvgIcon'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

/**
 * 图片展示：支持外链图片 URL（用户自担风险：外链失效时降级为 SVG 图标 + 渐变占位）。
 * src: 外链图片 URL（http/https 开头）
 * gradient: 无 src 时的渐变背景
 * icon: 无 src 时的 SVG 图标名称；emoji 仅用于兼容旧数据并映射到 SVG
 */
export function ImageDisplay({ props, style, animStyle }: Props) {
  const icon = str(props.icon || props.emoji, 'image')
  const caption = str(props.caption)
  const gradient = str(props.gradient, 'linear-gradient(135deg, #6366f1, #38bdf8)')
  const src = str(props.src)
  const imageRadius = pickNum(style, 'imageBorderRadius', 'image-border-radius') || 18
  const captionSize = pickNum(style, 'captionFontSize', 'caption-font-size') || 18
  const captionBg = pickStyle(style, 'captionBackground', 'caption-background') || 'rgba(0,0,0,0.35)'
  const css = { ...toCss(style), ...animStyle } as CSSProperties

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', borderRadius: imageRadius, overflow: 'hidden' }}>
      <div
        style={{
          flex: 1,
          position: 'relative',
          background: src ? `url(${src}) center/cover` : gradient,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {!src ? <VideoIcon name={icon} label={caption} size={96} color={pickStyle(style, 'iconColor', 'icon-color') || '#ffffff'} style={{ opacity: 0.9 }} /> : null}
      </div>
      {caption ? (
        <div style={{ padding: '14px 18px', background: captionBg, fontSize: captionSize, opacity: 0.9 }}>{caption}</div>
      ) : null}
    </div>
  )
}
