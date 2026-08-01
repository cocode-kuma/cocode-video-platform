import { useEffect, useMemo, useRef, useState } from 'react'
import type { Page, SubtitleStyle } from '../api/types'
import { composePreviewHtml } from '../lib/runtime'

interface Props {
  html: string
  pages: Page[]
  currentPage: number
  editMode: boolean
  subtitleStyle: SubtitleStyle
  narrations: string[]
  playing: boolean
  onGotoPage: (index: number) => void
  onToggleEditMode: (on: boolean) => void
  onSubmitEdit: (instruction: string) => void
  onCancelEdit: () => void
  onTogglePlay: () => void
}

export default function Preview({
  html,
  pages,
  currentPage,
  editMode,
  subtitleStyle,
  narrations,
  playing,
  onGotoPage,
  onToggleEditMode,
  onSubmitEdit,
  onCancelEdit,
  onTogglePlay,
}: Props) {
  const iframeRef = useRef<HTMLIFrameElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  const [selected, setSelected] = useState<{ selector: string; text: string; index: number } | null>(null)

  const srcDoc = useMemo(
    () => composePreviewHtml(html, { editMode: false, subtitleStyle, narrations, currentPage: 1 }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [html, narrations],
  )

  // 缩放适配
  useEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const w = el.clientWidth
      setScale(Math.min(w / 1280, 1))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const post = (msg: Record<string, unknown>) => {
    iframeRef.current?.contentWindow?.postMessage({ source: 'km-parent', ...msg }, '*')
  }

  // iframe 加载完成后同步状态
  const onLoaded = () => {
    post({ type: 'goto', index: currentPage })
    post({ type: 'setEditMode', on: editMode })
    post({ type: 'setSubtitle', style: subtitleStyle })
  }

  useEffect(() => { post({ type: 'goto', index: currentPage }) }, [currentPage])
  useEffect(() => { post({ type: 'setEditMode', on: editMode }) }, [editMode])
  useEffect(() => { post({ type: 'setSubtitle', style: subtitleStyle }) }, [subtitleStyle])

  // 接收点选消息
  useEffect(() => {
    const handler = (e: MessageEvent) => {
      const d = e.data || {}
      if (d.source !== 'km' || d.type !== 'elementClicked') return
      setSelected({ selector: d.selector, text: d.text, index: d.index })
    }
    window.addEventListener('message', handler)
    return () => window.removeEventListener('message', handler)
  }, [])

  if (!html) {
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
          <div style={{ fontSize: 44, marginBottom: 10 }}>🎥</div>
          <div>预览区 · 生成的视频将在此实时渲染</div>
        </div>
      </div>
    )
  }

  const pageCount = pages.length || 1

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
          <button className="btn btn-ghost btn-sm" onClick={onTogglePlay}>
            {playing ? '⏸ 暂停' : '▶ 播放'}
          </button>
        </div>
        <div className="row gap-8">
          <button
            className="btn btn-sm"
            onClick={() => onToggleEditMode(!editMode)}
            style={{
              background: editMode ? 'var(--accent-grad)' : 'var(--surface-2)',
              color: editMode ? '#fff' : 'var(--text-muted)',
              border: `1px solid ${editMode ? 'transparent' : 'var(--border)'}`,
            }}
          >
            {editMode ? '✏️ 点选修改中…' : '✏️ 点选修改'}
          </button>
        </div>
      </div>

      {/* 预览舞台 */}
      <div
        ref={wrapRef}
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
        }}
      >
        <div style={{ width: 1280 * scale, height: 720 * scale, position: 'relative' }}>
          <iframe
            ref={iframeRef}
            srcDoc={srcDoc}
            onLoad={onLoaded}
            title="preview"
            style={{
              width: 1280,
              height: 720,
              border: 'none',
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
              pointerEvents: editMode ? 'auto' : 'none',
            }}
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
              <strong style={{ fontSize: 13 }}>✏️ 修改第 {selected.index} 页选中元素</strong>
              <button className="btn btn-sm" onClick={() => { setSelected(null); onCancelEdit() }} style={{ color: 'var(--text-dim)' }}>
                ✕
              </button>
            </div>
            {selected.text && (
              <div className="muted" style={{ fontSize: 12, marginBottom: 8, padding: 8, background: 'var(--surface-2)', borderRadius: 6 }}>
                当前文字：{selected.text}
              </div>
            )}
            <EditInput
              onSubmit={(v) => { onSubmitEdit(v); setSelected(null) }}
            />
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
        placeholder="如：改成红色 / 字号变大 / 文字改为…"
      />
      <button className="btn btn-primary btn-sm" disabled={!v.trim()} onClick={() => onSubmit(v.trim())}>
        修改
      </button>
    </div>
  )
}
