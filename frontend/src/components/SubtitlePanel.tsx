import type { SubtitleConfig } from '../api/types'

interface Props {
  style: SubtitleConfig
  onChange: (s: SubtitleConfig) => void
}

const COLORS = ['#FFFFFF', '#FFD748', '#6366F1', '#22D3EE', '#F472B6', '#000000']
const POSITIONS: { v: SubtitleConfig['position']; label: string }[] = [
  { v: 'top', label: '顶部' },
  { v: 'center', label: '居中' },
  { v: 'bottom', label: '底部' },
]

// 5 套字幕预设
const PRESETS: { name: string; s: SubtitleConfig }[] = [
  { name: '经典', s: { enabled: true, font: 'sans-serif', color: '#FFFFFF', size: 28, position: 'bottom', background: 'rgba(0,0,0,0.45)', dual: false } },
  { name: '极简', s: { enabled: true, font: 'sans-serif', color: '#FFFFFF', size: 30, position: 'bottom', background: 'transparent', dual: false } },
  { name: '居中大字', s: { enabled: true, font: 'sans-serif', color: '#FFFFFF', size: 40, position: 'center', background: 'rgba(0,0,0,0.6)', dual: false } },
  { name: '高亮黄', s: { enabled: true, font: 'sans-serif', color: '#FFD748', size: 30, position: 'bottom', background: 'rgba(0,0,0,0.55)', dual: false } },
  { name: '顶部', s: { enabled: true, font: 'sans-serif', color: '#FFFFFF', size: 26, position: 'top', background: 'rgba(0,0,0,0.5)', dual: false } },
]

export default function SubtitlePanel({ style, onChange }: Props) {
  const set = (patch: Partial<SubtitleConfig>) => onChange({ ...style, ...patch })
  const matchPreset = (s: SubtitleConfig) =>
    PRESETS.find((p) => p.s.position === s.position && p.s.color === s.color && p.s.size === s.size && p.s.background === s.background)?.name

  return (
    <div className="col gap-12">
      <div className="spread">
        <span style={{ fontWeight: 600 }}>💬 字幕</span>
        <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}>
          <input type="checkbox" checked={style.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
          显示字幕
        </label>
      </div>

      <div>
        <label className="dim" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>预设</label>
        <div className="row gap-8" style={{ flexWrap: 'wrap' }}>
          {PRESETS.map((p) => {
            const active = matchPreset(style) === p.name
            return (
              <button
                key={p.name}
                className="btn btn-sm"
                onClick={() => onChange({ ...p.s, dual: style.dual })}
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                  color: active ? 'var(--text)' : 'var(--text-muted)',
                }}
              >
                {p.name}
              </button>
            )
          })}
        </div>
      </div>

      <div>
        <label className="dim" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>颜色</label>
        <div className="row gap-8">
          {COLORS.map((c) => (
            <button
              key={c}
              onClick={() => set({ color: c })}
              style={{
                width: 26,
                height: 26,
                borderRadius: 6,
                background: c,
                border: style.color === c ? '2px solid var(--accent)' : '2px solid var(--border)',
                cursor: 'pointer',
              }}
            />
          ))}
          <input type="color" value={style.color} onChange={(e) => set({ color: e.target.value })} style={{ width: 28, height: 28, border: 'none', background: 'none' }} />
        </div>
      </div>

      <div>
        <label className="dim" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>
          字号 {style.size}px
        </label>
        <input type="range" min={18} max={48} value={style.size} onChange={(e) => set({ size: Number(e.target.value) })} style={{ width: '100%' }} />
      </div>

      <div>
        <label className="dim" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>位置</label>
        <div className="row gap-8">
          {POSITIONS.map((p) => (
            <button
              key={p.v}
              className="btn btn-sm"
              onClick={() => set({ position: p.v })}
              style={{
                flex: 1,
                background: style.position === p.v ? 'var(--accent-soft)' : 'var(--surface-2)',
                border: `1px solid ${style.position === p.v ? 'var(--accent)' : 'var(--border)'}`,
                color: style.position === p.v ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: 'var(--text-muted)', cursor: 'pointer' }}>
        <input type="checkbox" checked={!!style.dual} onChange={(e) => set({ dual: e.target.checked })} />
        双语字幕（将含换行的字幕按主/副两行渲染）
      </label>
    </div>
  )
}
