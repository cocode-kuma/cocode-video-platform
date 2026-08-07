import { useState, type ChangeEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchArticle } from '../api/studio'
import type { AspectRatio, ThemeKey } from '../api/types'
import { useAuth } from '../context/AuthContext'
import { TEMPLATES, type Template } from '../remotion/templates'

const THEMES: { key: ThemeKey; label: string; emoji: string }[] = [
  { key: '商务', label: '商务', emoji: '💼' },
  { key: '科技', label: '科技', emoji: '🚀' },
  { key: '生活', label: '生活', emoji: '🌿' },
  { key: '美食', label: '美食', emoji: '🍜' },
  { key: '旅行', label: '旅行', emoji: '✈️' },
]

const ASPECTS: { v: AspectRatio; label: string; sub: string }[] = [
  { v: '16:9', label: '横屏', sub: '16:9' },
  { v: '9:16', label: '竖屏', sub: '9:16' },
  { v: '1:1', label: '方形', sub: '1:1' },
]

const EXAMPLES = [
  '帮我做一个 30 秒的咖啡店介绍视频',
  '做一个产品发布会开场动画',
  '生成一个春季新品上市宣传视频',
  '做一个 30 秒的旅行vlog片头',
]

export default function Home() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const isPro = user?.plan === 'pro'
  const [topic, setTopic] = useState('')
  const [theme, setTheme] = useState<ThemeKey>('商务')
  const [aspect, setAspect] = useState<AspectRatio>('16:9')
  const [tpl, setTpl] = useState<Template | null>(null)
  const [accent, setAccent] = useState<string | null>(null)
  const [url, setUrl] = useState('')
  const [fetching, setFetching] = useState(false)
  const [article, setArticle] = useState<{ title: string; text: string; chars: number } | null>(null)

  const pickTpl = (t: Template) => {
    if (t.pro && !isPro) {
      alert('这是 Pro 专属模板，请登录并升级 Pro 后使用。')
      return
    }
    if (tpl?.id === t.id) {
      setTpl(null)
      setAccent(null)
    } else {
      setTpl(t)
      setAccent(t.variants[0].accent)
      setTheme(t.theme)
    }
  }

  const start = (t?: string) => {
    const text = (t ?? topic).trim()
    if (!text) return
    const templateHint = tpl && accent ? `${tpl.hint} 主色调采用 ${accent}。` : undefined
    navigate('/studio', { state: { topic: text, theme, aspect, template: templateHint } })
  }

  const fetchFromUrl = async () => {
    const u = url.trim()
    if (!u || fetching) return
    setFetching(true)
    try {
      const r = await fetchArticle(u)
      setArticle(r)
    } catch (err: any) {
      alert(`抓取失败：${err.message}`)
    } finally {
      setFetching(false)
    }
  }

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (!f) return
    const reader = new FileReader()
    reader.onload = () => {
      const text = String(reader.result || '').slice(0, 4000)
      setArticle({ title: f.name, text, chars: text.length })
    }
    reader.readAsText(f)
    e.target.value = ''
  }

  const startFromArticle = () => {
    if (!article?.text) return
    const templateHint = tpl && accent ? `${tpl.hint} 主色调采用 ${accent}。` : undefined
    navigate('/studio', {
      state: { topic: article.title || '文章转视频', theme, aspect, template: templateHint, context: article.text },
    })
  }

  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '64px 24px 48px', textAlign: 'center' }}>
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
        ✨ 对话式 AI 视频创作 · 可编辑可导出
      </div>
      <h1 style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.2, margin: '0 0 14px' }}>
        你只需要说，
        <br />
        <span style={{ background: 'var(--accent-grad)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
          剩下的事交给酷码
        </span>
      </h1>
      <p style={{ color: 'var(--text-muted)', fontSize: 16, margin: '0 0 36px' }}>
        输入一句话主题，AI 自动生成内容、组件、配色与动画，配音字幕一键搞定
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
          开始创作 -&gt;
        </button>
      </div>

      {/* 文章/链接转视频 */}
      <div style={{ marginTop: 16 }}>
        <div className="panel" style={{ padding: 12, textAlign: 'left' }}>
          <div className="dim" style={{ fontSize: 13, marginBottom: 8 }}>📄 或：粘贴文章链接 / 上传文档，一键转视频</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && fetchFromUrl()}
              placeholder="https://… 文章链接"
              className="input"
              style={{ flex: 1 }}
            />
            <button className="btn btn-sm" onClick={fetchFromUrl} disabled={!url.trim() || fetching}>
              {fetching ? '抓取中…' : '抓取'}
            </button>
            <label className="btn btn-ghost btn-sm" style={{ cursor: 'pointer' }}>
              上传文档
              <input type="file" accept=".txt,.md,text/plain" hidden onChange={onFile} />
            </label>
          </div>
          {article && (
            <div className="km-fade" style={{ marginTop: 10, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span className="dim" style={{ fontSize: 12, flex: 1, minWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                ✓ 已读取 <b>{article.chars}</b> 字 · {article.title}
              </span>
              <button className="btn btn-primary btn-sm" onClick={startFromArticle}>
                以此内容生成视频 -&gt;
              </button>
              <button className="btn btn-ghost btn-sm" onClick={() => setArticle(null)}>
                清除
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 画幅 */}
      <div style={{ marginTop: 24, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        {ASPECTS.map((a) => {
          const active = aspect === a.v
          return (
            <button
              key={a.v}
              onClick={() => setAspect(a.v)}
              className="btn btn-sm"
              style={{
                background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                color: active ? 'var(--text)' : 'var(--text-muted)',
              }}
            >
              {a.label} <span className="dim" style={{ fontSize: 11 }}>{a.sub}</span>
            </button>
          )
        })}
      </div>

      {/* 主题风格 */}
      <div style={{ marginTop: 16, display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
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

      {/* 场景模板（可选，默认 AI 自由创作） */}
      <div style={{ marginTop: 28 }}>
        <div className="dim" style={{ fontSize: 13, marginBottom: 12 }}>
          场景模板 {tpl ? `· 已选「${tpl.name}」` : '· 可选，默认 AI 自由创作'}
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', flexWrap: 'wrap', maxWidth: 620, margin: '0 auto' }}>
          {TEMPLATES.map((t) => {
            const active = tpl?.id === t.id
            const locked = t.pro && !isPro
            return (
              <button
                key={t.id}
                onClick={() => pickTpl(t)}
                className="btn btn-sm"
                style={{
                  background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
                  border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
                  color: active ? 'var(--text)' : locked ? 'var(--text-muted)' : 'var(--text-muted)',
                  opacity: locked ? 0.7 : 1,
                }}
              >
                {locked && '🔒 '}{t.name}
              </button>
            )
          })}
        </div>
        {tpl && (
          <div style={{ marginTop: 12, display: 'flex', gap: 10, justifyContent: 'center', alignItems: 'center' }}>
            <span className="dim" style={{ fontSize: 12 }}>配色变体</span>
            {tpl.variants.map((v) => {
              const active = accent === v.accent
              return (
                <button
                  key={v.id}
                  title={v.label}
                  onClick={() => setAccent(v.accent)}
                  style={{
                    width: 26, height: 26, borderRadius: '50%', padding: 0, cursor: 'pointer',
                    background: v.accent,
                    border: active ? '3px solid var(--text)' : '3px solid transparent',
                    boxShadow: active ? '0 0 0 2px var(--surface)' : 'none',
                  }}
                />
              )
            })}
          </div>
        )}
      </div>

      {/* 示例 */}
      <div style={{ marginTop: 40 }}>
        <div className="dim" style={{ fontSize: 13, marginBottom: 12 }}>没灵感？试试这些</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 520, margin: '0 auto' }}>
          {EXAMPLES.map((ex) => (
            <button
              key={ex}
              onClick={() => { setTopic(ex); start(ex) }}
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
