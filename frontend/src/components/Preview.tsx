import { useEffect, useRef, useState } from 'react'
import { Player, type PlayerRef } from '@remotion/player'
import { VideoComposition, pageStartFrame, totalFrames } from '../remotion/VideoComposition'
import type { ProjectDocument, SubtitleConfig } from '../remotion/schema/types'

interface Props {
  document: ProjectDocument | null
  audioUrls: Record<number, string>
  subtitleStyle: SubtitleConfig
  currentPage: number
  editMode: boolean
  onGotoPage: (index: number) => void
  onToggleEditMode: (on: boolean) => void
  onSubmitEdit: (instruction: string, pageId?: string, elementId?: string) => void
  onCancelEdit: () => void
}

function elementText(doc: ProjectDocument, pageId: string, elementId: string): string {
  const page = doc.pages.find((p) => p.id === pageId)
  const el = page?.elements.find((e) => e.id === elementId)
  if (!el) return ''
  const p = el.props || {}
  const cand = p.text ?? p.value ?? p.title ?? p.caption ?? ''
  if (cand) return String(cand)
  if (Array.isArray(p.items)) return p.items.slice(0, 3).join(' / ')
  return ''
}

export default function Preview({
  document: doc,
  audioUrls,
  subtitleStyle,
  currentPage,
  editMode,
  onGotoPage,
  onToggleEditMode,
  onSubmitEdit,
  onCancelEdit,
}: Props) {
  const playerRef = useRef<PlayerRef>(null)
  const [selected, setSelected] = useState<{ pageId: string; elementId: string; text: string } | null>(null)

  // 翻页时 seek 到对应帧
  useEffect(() => {
    if (!doc || !playerRef.current) return
    playerRef.current.seekTo(pageStartFrame(doc, currentPage))
  }, [currentPage, doc])

  // 切换文档时回到首页
  useEffect(() => {
    setSelected(null)
    if (playerRef.current) playerRef.current.seekTo(0)
  }, [doc?.meta.title]) // eslint-disable-line react-hooks/exhaustive-deps

  const handleSelect = (pageId: string, elementId: string) => {
    if (!doc) return
    setSelected({ pageId, elementId, text: elementText(doc, pageId, elementId) })
  }

  if (!doc || doc.pages.length === 0) {
    return (
      <div
        style={{
          flex: 1,
          display: 'grid',
          placeItems: 'center',
          color: 'var(--text-dim)',
          background: 'var(--surface)',
          borderRadius: 12,
          border: '1px dashed var(--border)',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div style={{ width: 44, height: 44, margin: '0 auto 12px', display: 'grid', placeItems: 'center', border: '1px solid var(--border)', borderRadius: 12, color: 'var(--text-dim)' }}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="6" width="13" height="12" rx="2" /><path d="m16 10 5-3v10l-5-3" />
            </svg>
          </div>
          <div>预览区 · 生成的视频将在此实时渲染</div>
        </div>
      </div>
    )
  }

  const pageCount = doc.pages.length

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0, flex: 1 }}>
      {/* 工具条 */}
      <div className="spread" style={{ flexWrap: 'wrap', gap: 8 }}>
        <div className="row gap-8">
          <button className="btn btn-ghost btn-sm" onClick={() => onGotoPage(Math.max(1, currentPage - 1))} disabled={currentPage <= 1}>
            ‹ 上一页
          </button>
          <span className="muted" style={{ fontSize: 13, minWidth: 56, textAlign: 'center' }}>
            {currentPage} / {pageCount}
          </span>
          <button className="btn btn-ghost btn-sm" onClick={() => onGotoPage(Math.min(pageCount, currentPage + 1))} disabled={currentPage >= pageCount}>
            下一页 ›
          </button>
        </div>
        <button
          className="btn btn-sm"
          onClick={() => { onToggleEditMode(!editMode); if (editMode) setSelected(null) }}
          style={{
            background: editMode ? 'var(--accent-grad)' : 'var(--surface-2)',
            color: editMode ? '#fff' : 'var(--text-muted)',
            border: `1px solid ${editMode ? 'transparent' : 'var(--border)'}`,
          }}
        >
          {editMode ? '点选修改中…（点元素）' : '点选修改'}
        </button>
      </div>

      {/* 预览舞台 */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          background: '#000',
          borderRadius: 12,
          overflow: 'hidden',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 8,
        }}
      >
        <div style={{ width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%' }}>
          <Player
            ref={playerRef}
            component={VideoComposition}
            inputProps={{
              document: doc,
              audioUrls,
              subtitleStyle,
              editMode,
              selectedElementId: selected?.elementId,
              onSelectElement: editMode ? handleSelect : undefined,
            }}
            durationInFrames={totalFrames(doc)}
            fps={doc.meta.fps}
            compositionWidth={doc.meta.width}
            compositionHeight={doc.meta.height}
            style={{ width: '100%', height: '100%' }}
            controls
            loop
          />
        </div>

        {/* 点选修改浮层 */}
        {selected && (
          <div
            className="km-fade"
            style={{
              position: 'absolute',
              left: 12,
              right: 12,
              bottom: 12,
              background: 'var(--surface)',
              border: '1px solid var(--accent)',
              borderRadius: 12,
              padding: 14,
              boxShadow: 'var(--shadow)',
            }}
          >
            <div className="spread" style={{ marginBottom: 8 }}>
              <strong style={{ fontSize: 13 }}>修改选中元素</strong>
              <button className="btn btn-sm" onClick={() => { setSelected(null); onCancelEdit() }} style={{ color: 'var(--text-dim)' }}>
                ✕
              </button>
            </div>
            {selected.text && (
              <div className="muted" style={{ fontSize: 12, marginBottom: 8, padding: 8, background: 'var(--surface-2)', borderRadius: 6 }}>
                当前内容：{selected.text}
              </div>
            )}
            <EditInput onSubmit={(v) => { onSubmitEdit(v, selected.pageId, selected.elementId); setSelected(null) }} />
          </div>
        )}
      </div>
    </div>
  )
}

function EditInput({ onSubmit }: { onSubmit: (v: string) => void }) {
  const [v, setV] = useState('')
  return (
    <div className="row gap-8">
      <input
        className="input"
        autoFocus
        value={v}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && v.trim() && onSubmit(v.trim())}
        placeholder="如：改成红色 / 字号变大 / 文字改为… / 换成饼图"
      />
      <button className="btn btn-primary btn-sm" disabled={!v.trim()} onClick={() => onSubmit(v.trim())}>
        修改
      </button>
    </div>
  )
}
