import { AbsoluteFill, useCurrentFrame } from 'remotion'
import type { Page, SubtitleConfig } from './schema/types'

const POS_STYLE: Record<string, { justify: string; align: string; pad: string }> = {
  top: { justify: 'flex-start', align: 'center', pad: '8% 0 0' },
  center: { justify: 'center', align: 'center', pad: '0' },
  bottom: { justify: 'flex-end', align: 'center', pad: '0 0 8%' },
}

/** 全局字幕层：按当前帧定位到所在页，显示该页 subtitle 文本。 */
export const SubtitleLayer: React.FC<{
  pages: Page[]
  fps: number
  style?: SubtitleConfig
}> = ({ pages, fps, style }) => {
  const frame = useCurrentFrame()
  if (!style?.enabled || pages.length === 0) return null

  let acc = 0
  let active: Page | undefined
  for (const p of pages) {
    const dur = Math.round(p.durationSec * fps)
    if (frame < acc + dur) {
      active = p
      break
    }
    acc += dur
  }
  active = active || pages[pages.length - 1]
  const text = active.subtitle?.trim()
  if (!text) return null

  // 双语字幕：按换行拆成主/副两行（主行大，副行小且半透明）
  const dualLines = style.dual ? text.split(/\n+/).map((s) => s.trim()).filter(Boolean) : null
  const lines = dualLines && dualLines.length >= 2 ? dualLines : null

  const pos = POS_STYLE[style.position] || POS_STYLE.bottom
  const lineStyle = (i: number) => ({
    fontFamily: style.font,
    color: i === 0 ? style.color : style.color,
    fontSize: i === 0 ? style.size : Math.round(style.size * 0.62),
    opacity: i === 0 ? 1 : 0.82,
    background: style.background,
    padding: '6px 16px',
    borderRadius: 8,
    lineHeight: 1.4,
    boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
    display: 'inline-block',
    marginTop: i === 0 ? 0 : 6,
  })
  return (
    <AbsoluteFill style={{ display: 'flex', justifyContent: pos.justify, alignItems: pos.align, pointerEvents: 'none' }}>
      <div
        style={{
          padding: pos.pad,
          width: '100%',
          textAlign: 'center',
        }}
      >
        {lines ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {lines.map((ln, i) => (
              <span key={i} style={lineStyle(i)}>
                {ln}
              </span>
            ))}
          </div>
        ) : (
          <span style={lineStyle(0)}>{text}</span>
        )}
      </div>
    </AbsoluteFill>
  )
}
