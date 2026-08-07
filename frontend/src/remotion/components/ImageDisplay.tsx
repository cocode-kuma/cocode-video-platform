import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

/**
 * 图片展示：不引用外链资源（保持可离线/可渲染）。
 * 用渐变 + emoji 插画 + 标题模拟"大图感"；可选 src 走外链（仅浏览器预览可见，渲染需绝对 URL）。
 */
export function ImageDisplay({ props, style, animStyle }: Props) {
  const emoji = str(props.emoji, '🖼️')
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
        {!src ? <div style={{ fontSize: 96, opacity: 0.9 }}>{emoji}</div> : null}
      </div>
      {caption ? (
        <div style={{ padding: '14px 18px', background: captionBg, fontSize: captionSize, opacity: 0.9 }}>{caption}</div>
      ) : null}
    </div>
  )
}
