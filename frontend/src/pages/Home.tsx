import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { ThemeKey } from '../api/types'

const THEMES: { key: ThemeKey; label: string; emoji: string }[] = [
  { key: '商务', label: '商务', emoji: '💼' },
  { key: '科技', label: '科技', emoji: '🚀' },
  { key: '生活', label: '生活', emoji: '🌿' },
  { key: '美食', label: '美食', emoji: '🍜' },
  { key: '旅行', label: '旅行', emoji: '✈️' },
]

const EXAMPLES = [
  '帮我做一个 30 秒的咖啡店介绍视频',
  '做一个产品发布会开场动画',
  '生成一个春季新品上市宣传视频',
  '做一个 30 秒的旅行vlog片头',
]

export default function Home() {
  const navigate = useNavigate()
  const [topic, setTopic] = useState('')
  const [theme, setTheme] = useState<ThemeKey>('商务')

  const start = (t?: string) => {
    const text = (t ?? topic).trim()
    if (!text) return
    navigate('/studio', { state: { topic: text, theme } })
  }

  return (
    <div
      style={{
        maxWidth: 720,
        margin: '0 auto',
        padding: '64px 24px 48px',
        textAlign: 'center',
      }}
    >
      <div
        className="km-fade"
        style={{
          display: 'inline-block',
          padding: '6px 14px',
          borderRadius: 999,
          background: 'var(--accent-soft)',
          color: 'var(--accent)',
          fontSize: 13,
          fontWeight: 500,
          marginBottom: 22,
        }}
      >
        ✨ 对话式 AI 视频创作 · 生成可编辑的 HTML 视频
      </div>
      <h1 style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.2, margin: '0 0 14px' }}>
        你只需要说，
        <br />
        <span
          style={{
            background: 'var(--accent-grad)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          剩下的事交给酷码
        </span>
      </h1>
      <p style={{ color: 'var(--text-muted)', fontSize: 16, margin: '0 0 36px' }}>
        输入一句话主题，AI 生成脚本、制作动画视频、配音字幕，一键导出 MP4
      </p>

      {/* 输入框 */}
      <div className="panel" style={{ padding: 8, display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && start()}
          placeholder="你想做什么视频？例如：帮我做一个 30 秒的咖啡店介绍视频"
          className="input"
          style={{ border: 'none', background: 'transparent', fontSize: 15 }}
          autoFocus
        />
        <button className="btn btn-primary" onClick={() => start()} disabled={!topic.trim()}>
          开始创作 →
        </button>
      </div>

      {/* 主题风格 */}
      <div style={{ marginTop: 24, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        {THEMES.map((t) => {
          const active = theme === t.key
          return (
            <button
              key={t.key}
              onClick={() => setTheme(t.key)}
              className="btn btn-sm"
              style={{
                background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                color: active ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              <span>{t.emoji}</span> {t.label}
            </button>
          )
        })}
      </div>

      {/* 示例 */}
      <div style={{ marginTop: 40 }}>
        <div className="dim" style={{ fontSize: 13, marginBottom: 12 }}>
          没灵感？试试这些
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 520, margin: '0 auto' }}>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => {
                setTopic(ex)
                start(ex)
              }}
              className="btn btn-ghost"
              style={{ justifyContent: 'flex-start', textAlign: 'left', color: 'var(--text-muted)' }}
            >
              {ex}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
