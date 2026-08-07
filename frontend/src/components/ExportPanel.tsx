import { exportSourceUrl } from '../api/studio'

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
  plan?: string
  state: ExportState | null
  onExportMp4: () => void
}

export default function ExportPanel({ projectId, hasVideo, plan, state, onExportMp4 }: Props) {
  const done = state && state.url && !state.active
  const isPro = plan === 'pro'
  return (
    <div className="col gap-12">
      <span style={{ fontWeight: 600 }}>📤 导出</span>

      <button
        className="btn btn-ghost"
        disabled={!hasVideo}
        onClick={() => projectId && window.open(exportSourceUrl(projectId), '_blank')}
      >
        ⬇ 下载 Remotion 源码工程
      </button>
      <div className="dim" style={{ fontSize: 12, marginTop: -4 }}>
        含组件库与当前视频数据，可本地二次渲染
      </div>

      <button className="btn btn-primary" disabled={!hasVideo || state?.active} onClick={onExportMp4}>
        {state?.active ? <><span className="spinner" /> 导出中…</> : `🎬 导出 MP4（${isPro ? '1080p' : '720p'}）`}
      </button>
      {!isPro && (
        <div className="dim" style={{ fontSize: 12, marginTop: -6 }}>
          免费版 720p 带水印 · 升级 Pro 解锁 1080p 无水印
        </div>
      )}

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
