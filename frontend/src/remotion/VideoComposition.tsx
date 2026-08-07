import { AbsoluteFill, Audio, Sequence } from 'remotion'
import type { ProjectDocument, SubtitleConfig } from './schema/types'
import { PageScene } from './PageScene'
import { SubtitleLayer } from './SubtitleLayer'
import { Watermark } from './Watermark'

/** 文档总帧数：各页时长之和 + 1 秒尾帧。 */
export function totalFrames(d: ProjectDocument): number {
  const body = d.pages.reduce((a, p) => a + p.durationSec, 0)
  return Math.ceil(body * d.meta.fps) + d.meta.fps
}

/** 某页起始帧。 */
export function pageStartFrame(d: ProjectDocument, pageIndex: number): number {
  let f = 0
  for (const p of d.pages) {
    if (p.index === pageIndex) break
    f += Math.max(1, Math.round(p.durationSec * d.meta.fps))
  }
  return f
}

export type VideoCompositionProps = {
  document: ProjectDocument
  /** 每页 TTS 音频 URL（页 index -> url）。预览用相对路径，渲染用绝对路径。 */
  audioUrls?: Record<number, string>
  subtitleStyle?: SubtitleConfig
  /** 免费版导出时传 true 叠加水印。 */
  watermark?: boolean
  /** 预览点选（仅浏览器 Player 用，渲染时忽略）。 */
  editMode?: boolean
  selectedElementId?: string
  onSelectElement?: (pageId: string, elementId: string) => void
}

export const VideoComposition: React.FC<VideoCompositionProps> = ({
  document: doc,
  audioUrls,
  subtitleStyle,
  watermark,
  editMode,
  selectedElementId,
  onSelectElement,
}) => {
  const { fps } = doc.meta

  let offset = 0
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      {doc.pages.map((page) => {
        const dur = Math.max(1, Math.round(page.durationSec * fps))
        const from = offset
        offset += dur
        return (
          <Sequence key={page.id} from={from} durationInFrames={dur} name={`P${page.index}-${page.id}`}>
            <PageScene
              page={page}
              editMode={editMode}
              selectedElementId={selectedElementId}
              onSelectElement={onSelectElement}
            />
            {audioUrls?.[page.index] ? <Audio src={audioUrls[page.index]} /> : null}
          </Sequence>
        )
      })}
      <SubtitleLayer pages={doc.pages} fps={fps} style={subtitleStyle} />
      {watermark ? <Watermark /> : null}
    </AbsoluteFill>
  )
}
