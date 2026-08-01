import type { ScriptData } from '../api/types'

interface Props {
  script: ScriptData
  onConfirm: () => void
  onRevise: () => void
  confirmed?: boolean
}

export default function ScriptCard({ script, onConfirm, onRevise, confirmed }: Props) {
  return (
    <div
      className="km-fade"
      style={{
        background: 'var(--surface-2)',
        border: '1px solid var(--border)',
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          padding: '12px 16px',
          borderBottom: '1px solid var(--border-soft)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
        }}
      >
        <span style={{ fontSize: 16 }}>📝</span>
        <strong style={{ flex: 1 }}>{script.title}</strong>
        <span className="dim" style={{ fontSize: 12 }}>
          {script.pages.length} 页 · 约 {script.pages.reduce((s, p) => s + (p.duration || 5), 0)} 秒
        </span>
      </div>
      {script.summary && (
        <div className="muted" style={{ padding: '10px 16px', fontSize: 13, borderBottom: '1px solid var(--border-soft)' }}>
          {script.summary}
        </div>
      )}
      <div style={{ maxHeight: 280, overflowY: 'auto' }}>
        {script.pages.map((p, i) => (
          <div
            key={i}
            style={{
              padding: '12px 16px',
              borderBottom: i < script.pages.length - 1 ? '1px solid var(--border-soft)' : 'none',
            }}
          >
            <div style={{ display: 'flex', gap: 10, alignItems: 'baseline' }}>
              <span
                style={{
                  flexShrink: 0,
                  width: 22,
                  height: 22,
                  borderRadius: 6,
                  background: 'var(--accent-soft)',
                  color: 'var(--accent)',
                  fontSize: 12,
                  fontWeight: 700,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {p.index}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: 14 }}>{p.title}</div>
                <div className="muted" style={{ fontSize: 13, marginTop: 2 }}>{p.content}</div>
                {p.narration && (
                  <div className="dim" style={{ fontSize: 12, marginTop: 4, fontStyle: 'italic' }}>
                    🎙 {p.narration}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      {!confirmed && (
        <div style={{ padding: 12, display: 'flex', gap: 8, borderTop: '1px solid var(--border-soft)' }}>
          <button className="btn btn-primary" style={{ flex: 1 }} onClick={onConfirm}>
            确认，生成视频
          </button>
          <button className="btn btn-ghost" onClick={onRevise}>
            要求修改
          </button>
        </div>
      )}
    </div>
  )
}
