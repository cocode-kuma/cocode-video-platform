import { exportHtmlUrl } from '../api/studio'

interface ExportState {
  active: boolean
  percent: number
  message: string
  url?: string
  filename?: string
}

interface Props {
  projectId?: string
  hasVideo: boolean
  state: ExportState | null
  onExportMp4: () => void
}

export default function ExportPanel({ projectId, hasVideo, state, onExportMp4 }: Props) {
  const done = state && state.url && !state.active
  return (
    <div className="col gap-12">
      <span style={{ fontWeight: 600 }}>📤 导出</span>

      <button
        className="btn btn-ghost"
        disabled={!hasVideo}
        onClick={() => projectId && window.open(exportHtmlUrl(projectId), '_blank')}
      >
        ⬇ 下载 HTML 源文件
      </button>
      <div className="dim" style={{ fontSize: 12, marginTop: -4 }}>
        可离线打开、二次编辑
      </div>

      <button className="btn btn-primary" disabled={!hasVideo || state?.active} onClick={onExportMp4}>
        {state?.active ? <><span className="spinner" /> 导出中…</> : '🎬 导出 MP4（720p）'}
      </button>

      {state && (
        <div className="km-fade">
          <div className="spread" style={{ fontSize: 12, marginBottom: 6 }}>
            <span className="muted">{state.message}</span>
            <span className="dim">{state.percent}%</span>
          </div>
          <div style={{ height: 6, background: 'var(--surface-3)', borderRadius: 3, overflow: 'hidden' }}>
            <div
              style={{
                width: `${state.percent}%`,
                height: '100%',
                background: 'var(--accent-grad)',
                transition: 'width .3s',
              }}
            />
          </div>
          {done && state.url && (
            <a
              href={state.url}
              download={state.filename || 'video.mp4'}
              className="btn btn-primary"
              style={{ marginTop: 10, textDecoration: 'none' }}
            >
              ⬇ 下载 {state.filename}
            </a>
          )}
        </div>
      )}
      <div className="dim" style={{ fontSize: 12 }}>
        服务器渲染 MP4，含配音与字幕
      </div>
    </div>
  )
}
