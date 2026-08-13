import type { Voice } from '../api/types'

interface Props {
  voices: Voice[]
  voice: string
  speed: number
  hasTts: boolean
  generating: boolean
  onChange: (voice: string, speed: number) => void
  onGenerate: () => void
}

const SPEEDS = [
  { v: 0.82, label: '舒缓' },
  { v: 0.92, label: '自然' },
  { v: 1.08, label: '明快' },
]

export default function VoicePanel({ voices, voice, speed, hasTts, generating, onChange, onGenerate }: Props) {
  return (
    <div className="col gap-12">
      <div className="spread">
        <span style={{ fontWeight: 600 }}>🎙 配音</span>
        {hasTts && <span style={{ color: 'var(--success)', fontSize: 12 }}>● 已生成</span>}
      </div>

      <div>
        <label className="dim" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>声音</label>
        <select className="select" value={voice} onChange={(e) => onChange(e.target.value, speed)}>
          {voices.map((v) => (
            <option key={v.id} value={v.id}>{v.name}（{v.desc}）</option>
          ))}
        </select>
      </div>

      <div>
        <label className="dim" style={{ fontSize: 12, display: 'block', marginBottom: 6 }}>语速</label>
        <div className="row gap-8">
          {SPEEDS.map((s) => (
            <button
              key={s.v}
              className="btn btn-sm"
              onClick={() => onChange(voice, s.v)}
              style={{
                flex: 1,
                background: speed === s.v ? 'var(--accent-soft)' : 'var(--surface-2)',
                border: `1px solid ${speed === s.v ? 'var(--accent)' : 'var(--border)'}`,
                color: speed === s.v ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <button className="btn btn-primary" onClick={onGenerate} disabled={generating}>
        {generating ? (
          <><span className="spinner" /> 生成中…</>
        ) : hasTts ? (
          '重新生成配音'
        ) : (
          '生成配音'
        )}
      </button>
      <div className="dim" style={{ fontSize: 12 }}>
        配音会按真实语速生成，并自动对齐场景时间
      </div>
    </div>
  )
}
