import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import ChatPanel from '../components/ChatPanel'
import Preview from '../components/Preview'
import PagesBar from '../components/PagesBar'
import VoicePanel from '../components/VoicePanel'
import SubtitlePanel from '../components/SubtitlePanel'
import ExportPanel from '../components/ExportPanel'
import {
  DEFAULT_SUBTITLE,
  generateTTS,
  getVoices,
  getProject,
  pageAction,
  streamEdit,
  streamExportMp4,
  streamHtml,
  streamScript,
  updateProject,
} from '../api/studio'
import type { ChatMessage, Page, Project, ScriptData, SubtitleStyle, ThemeKey, TtsAudio, Voice } from '../api/types'

// 会话级随机种子，避免刷新后恢复的消息 id 与新生成的 id 冲突
const _seed = Math.random().toString(36).slice(2, 8)
let _uid = 0
const uid = () => `m${_seed}${++_uid}`

type ToolTab = 'voice' | 'subtitle' | 'export'

// 持久化聊天记录时剔除瞬态（streaming 占位）消息与 streaming 标记
function serializeMessages(ms: ChatMessage[]): unknown[] {
  return ms
    .filter((m) => m.kind !== 'status')
    .map((m) => {
      const copy: Record<string, unknown> = { ...m }
      delete copy.streaming
      return copy
    })
}

export default function Studio() {
  const location = useLocation()
  const navigate = useNavigate()
  const { projectId: urlPid } = useParams()
  const initState = location.state as { topic?: string; theme?: ThemeKey } | null

  const [projectId, setProjectId] = useState<string | undefined>(urlPid)
  const [topic, setTopic] = useState(initState?.topic || '')
  const [theme, setTheme] = useState<ThemeKey>(initState?.theme || '商务')

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [script, setScript] = useState<ScriptData | null>(null)
  const [html, setHtml] = useState('')
  const [pages, setPages] = useState<Page[]>([])
  const [currentPage, setCurrentPage] = useState(1)
  const [editMode, setEditMode] = useState(false)
  const [streaming, setStreaming] = useState<{ kind: string; text: string } | null>(null)
  const [voices, setVoices] = useState<Voice[]>([])
  const [voice, setVoice] = useState('mimo_default')
  const [speed, setSpeed] = useState(1.0)
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>(DEFAULT_SUBTITLE)
  const [audios, setAudios] = useState<TtsAudio[]>([])
  const [hasTts, setHasTts] = useState(false)
  const [genTts, setGenTts] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [toolTab, setToolTab] = useState<ToolTab>('voice')
  const [exportState, setExportState] = useState<{ active: boolean; percent: number; message: string; url?: string; filename?: string } | null>(null)
  const [status, setStatus] = useState('idle')

  const streamRef = useRef({ kind: '', text: '' })
  const streamTimer = useRef<number | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const startedRef = useRef(false) // 首次自动开跑脚本只触发一次
  const loadedRef = useRef<string | null>(null) // 已加载/已认领的 projectId，避免重复加载覆盖
  const readyRef = useRef(false) // React state 与后端项目已同步，允许自动保存

  const narrations = useMemo(() => pages.map((p) => p.narration || ''), [pages])
  const audioMap = useMemo(() => {
    const m: Record<number, TtsAudio> = {}
    audios.forEach((a) => (m[a.index] = a))
    return m
  }, [audios])

  // 加载声音列表
  useEffect(() => {
    getVoices().then(setVoices).catch(() => {})
  }, [])

  // 认领项目：新项目首事件 started 时调用，写入 URL 以便刷新保留
  function adoptProject(pid: string | undefined) {
    if (!pid) return
    setProjectId(pid)
    loadedRef.current = pid
    readyRef.current = true
    if (urlPid !== pid) navigate(`/studio/${pid}`, { replace: true })
  }

  // 按 URL 加载已有项目（刷新 / 从「我的视频」打开）
  useEffect(() => {
    if (!urlPid) return
    if (loadedRef.current === urlPid) return
    loadedRef.current = urlPid
    readyRef.current = false
    getProject(urlPid).then((p) => {
      setProjectId(p.id)
      setTopic(p.topic)
      setHtml(p.html)
      if (p.theme) setTheme(p.theme as ThemeKey)
      const sc = (p.script as ScriptData) || null
      if (sc?.pages) {
        setScript(sc)
        setPages(sc.pages)
      } else {
        setScript(null)
        setPages([])
      }
      if (p.voice) setVoice(p.voice)
      if (p.speed) setSpeed(p.speed)
      if (p.subtitle_style && (p.subtitle_style as SubtitleStyle).color) {
        setSubtitleStyle(p.subtitle_style as SubtitleStyle)
      }
      setHasTts(p.has_tts)
      setStatus(p.status || 'idle')
      if (Array.isArray(p.messages) && p.messages.length) {
        setMessages(p.messages as ChatMessage[])
      } else {
        setMessages([
          { id: uid(), role: 'assistant', kind: 'text', content: `已打开「${p.title}」。你可以继续对话修改，或直接点选画面编辑。` },
        ])
      }
      readyRef.current = true
    })
  }, [urlPid])

  // 自动开始脚本生成（仅「无 URL 项目 + 来自首页 topic」时触发一次）
  useEffect(() => {
    if (startedRef.current) return
    if (initState?.topic && !urlPid) {
      startedRef.current = true
      startScript(initState.topic)
    }
    // eslint-disable-next-line react-hooks-exhaustive-deps
  }, [initState?.topic, urlPid])

  // 刷新重连：后端仍在生成时轮询 status，完成后恢复结果（不重复生成）
  useEffect(() => {
    if (!projectId) return
    if (streaming) return // 正常流式中不轮询
    const s = status || 'idle'
    if (!s.startsWith('generating')) return
    const kind = s.replace('generating_', '')
    const sid = uid()
    setMessages((ms) => [...ms, { id: sid, role: 'assistant', kind: 'status', content: kind }])
    beginStream(kind)
    let cancelled = false
    const iv = window.setInterval(async () => {
      if (cancelled) return
      try {
        const p = await getProject(projectId)
        const ps = p.status || 'idle'
        if (ps === 'idle' || ps === 'error') {
          cancelled = true
          window.clearInterval(iv)
          endStream()
          setStatus('idle')
          applyProject(p)
          setMessages((ms) =>
            ms.map((m) =>
              m.id === sid
                ? { ...m, kind: ps === 'error' ? 'error' : 'text', content: ps === 'error' ? '生成失败，请重试' : '已恢复生成结果 ✓' }
                : m,
            ),
          )
        }
      } catch {
        /* 继续轮询 */
      }
    }, 1500)
    return () => {
      cancelled = true
      window.clearInterval(iv)
      endStream()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, status])

  // ---------- 流式辅助 ----------
  function beginStream(kind: string) {
    streamRef.current = { kind, text: '' }
    setStreaming({ kind, text: '' })
    if (streamTimer.current) window.clearInterval(streamTimer.current)
    streamTimer.current = window.setInterval(() => {
      setStreaming({ ...streamRef.current })
    }, 200)
  }
  function endStream() {
    if (streamTimer.current) window.clearInterval(streamTimer.current)
    streamTimer.current = null
    setStreaming(null)
  }
  const onDelta = (content: string) => { streamRef.current.text += content }

  // ---------- 脚本生成 ----------
  async function startScript(t: string, feedback?: string) {
    setTopic(t)
    setStatus('generating_script')
    const sid = uid()
    setMessages((ms) => [
      ...ms,
      { id: uid(), role: 'user', kind: 'text', content: feedback ? `修改意见：${feedback}` : t },
      { id: sid, role: 'assistant', kind: 'status', content: 'script' },
    ])
    beginStream('script')
    try {
      let doneScript: ScriptData | null = null
      await streamScript({ topic: t, feedback, theme, projectId }, (e) => {
        if (e.type === 'started') adoptProject(e.project_id)
        else if (e.type === 'delta') onDelta(e.content)
        else if (e.type === 'done') doneScript = e.script || null
      })
      endStream()
      setStatus('idle')
      const sc = doneScript as ScriptData | null
      if (sc) {
        setScript(sc)
        setPages(sc.pages)
        setMessages((ms) =>
          ms
            .filter((m) => m.kind !== 'script')
            .map((m) => (m.id === sid ? { ...m, kind: 'script', content: '脚本已生成，请确认', script: sc } : m)),
        )
      }
    } catch (err: any) {
      endStream()
      setStatus('idle')
      setMessages((ms) => [...ms, { id: uid(), role: 'assistant', kind: 'error', content: String(err.message || err) }])
    }
  }

  // ---------- 确认脚本 -> 生成 HTML ----------
  async function confirmScript() {
    if (!script) return
    setStatus('generating_html')
    const sid = uid()
    setMessages((ms) => [
      ...ms,
      { id: uid(), role: 'user', kind: 'text', content: '确认脚本，开始生成视频' },
      { id: sid, role: 'assistant', kind: 'status', content: 'html' },
    ])
    beginStream('html')
    try {
      let doneHtml = ''
      await streamHtml({ script, theme, projectId }, (e) => {
        if (e.type === 'started') adoptProject(e.project_id)
        else if (e.type === 'delta') onDelta(e.content)
        else if (e.type === 'done') doneHtml = e.html || ''
      })
      endStream()
      setStatus('idle')
      if (doneHtml) {
        setHtml(doneHtml)
        setCurrentPage(1)
        setMessages((ms) =>
          ms.map((m) => (m.id === sid ? { ...m, kind: 'text', content: '视频已生成 ✓ 你可以点选画面或对话修改，右侧可配音与导出。' } : m)),
        )
        setToolTab('voice')
      }
    } catch (err: any) {
      endStream()
      setStatus('idle')
      setMessages((ms) => [...ms, { id: uid(), role: 'assistant', kind: 'error', content: String(err.message || err) }])
    }
  }

  // ---------- 修改（对话 / 点选） ----------
  async function doEdit(instruction: string, selector?: string, elementHtml?: string) {
    if (!script) {
      // 还没脚本：输入当作主题
      startScript(instruction)
      return
    }
    if (!html) {
      // 脚本待确认：输入当作修改意见
      startScript(topic, instruction)
      return
    }
    setStatus('generating_edit')
    const sid = uid()
    setMessages((ms) => [
      ...ms,
      { id: uid(), role: 'user', kind: 'text', content: instruction },
      { id: sid, role: 'assistant', kind: 'status', content: 'edit' },
    ])
    beginStream('edit')
    try {
      let doneHtml = ''
      await streamEdit({ html, instruction, selector, elementHtml, projectId }, (e) => {
        if (e.type === 'started') adoptProject(e.project_id)
        else if (e.type === 'delta') onDelta(e.content)
        else if (e.type === 'done') doneHtml = e.html || ''
      })
      endStream()
      setStatus('idle')
      if (doneHtml) {
        setHtml(doneHtml)
        setMessages((ms) => ms.map((m) => (m.id === sid ? { ...m, kind: 'text', content: '已应用修改 ✓' } : m)))
      }
    } catch (err: any) {
      endStream()
      setStatus('idle')
      setMessages((ms) => [...ms, { id: uid(), role: 'assistant', kind: 'error', content: String(err.message || err) }])
    }
  }

  // ---------- 页面剪辑 ----------
  async function onAction(action: 'delete' | 'move' | 'duplicate', index: number, target?: number) {
    if (!projectId) return
    try {
      const res = await pageAction(projectId, action, index, target)
      if (res.ok && res.project) {
        applyProject(res.project)
        if (currentPage > (res.project.script as ScriptData)?.pages?.length) {
          setCurrentPage(1)
        }
        setMessages((ms) => [...ms, { id: uid(), role: 'system', kind: 'text', content: `已${action === 'delete' ? '删除' : action === 'move' ? '调整顺序' : '复制'}第 ${index} 页` }])
      }
    } catch (e) {
      /* ignore */
    }
  }

  function applyProject(p: Project) {
    setHtml(p.html)
    const sc = (p.script as ScriptData) || null
    if (sc?.pages) {
      setScript(sc)
      setPages(sc.pages)
    }
  }

  // ---------- TTS ----------
  async function onGenerateTts() {
    if (!projectId) return
    setGenTts(true)
    try {
      const res = await generateTTS(projectId, voice, speed)
      setAudios(res.audios)
      setHasTts(true)
    } catch (err: any) {
      setMessages((ms) => [...ms, { id: uid(), role: 'assistant', kind: 'error', content: `配音生成失败：${err.message}` }])
    } finally {
      setGenTts(false)
    }
  }

  // ---------- 播放 ----------
  useEffect(() => {
    if (!playing) return
    const audio = audioRef.current
    const page = pages.find((p) => p.index === currentPage)
    const tts = audioMap[currentPage]
    let timer: number
    if (tts && tts.url && audio) {
      audio.src = tts.url
      audio.playbackRate = speed
      audio.play().catch(() => {})
      audio.onended = () => advance()
    } else {
      const dur = ((page?.duration || 5) * 1000) / speed
      timer = window.setTimeout(advance, dur)
    }
    function advance() {
      const last = pages[pages.length - 1]?.index || 1
      setCurrentPage((p) => {
        if (p >= last) { setPlaying(false); return p }
        return p + 1
      })
    }
    return () => { clearTimeout(timer); if (audio) { audio.pause(); audio.onended = null } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing, currentPage])

  // ---------- 导出 ----------
  async function onExportMp4() {
    if (!projectId) return
    setExportState({ active: true, percent: 0, message: '准备中…' })
    try {
      await streamExportMp4(projectId, (e) => {
        if (e.type === 'progress') setExportState({ active: true, percent: e.percent, message: e.message })
        else if (e.type === 'done') setExportState({ active: false, percent: 100, message: '导出完成', url: e.url, filename: e.filename })
        else if (e.type === 'error') setExportState({ active: false, percent: 0, message: `失败：${e.message}` })
      })
    } catch (err: any) {
      setExportState({ active: false, percent: 0, message: `失败：${err.message}` })
    }
  }

  // ---------- 自动保存 ----------
  useEffect(() => {
    if (!projectId) return
    if (!readyRef.current) return
    const generating = (status || '').startsWith('generating')
    const t = window.setTimeout(() => {
      const payload: Record<string, unknown> = {
        title: script?.title || topic || '未命名视频',
        topic,
        voice,
        speed,
        subtitle_style: subtitleStyle,
        has_tts: hasTts,
        messages: serializeMessages(messages),
      }
      // 生成中不回写 script/html，避免覆盖后端线程刚保存的新结果
      if (!generating) {
        payload.script = script || undefined
        payload.html = html || undefined
      }
      updateProject(projectId, payload).catch(() => {})
    }, 800)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, script, html, voice, speed, subtitleStyle, hasTts, messages, status])

  // ---------- 渲染 ----------
  const inputPlaceholder = !script
    ? '输入视频主题开始创作…'
    : !html
      ? '输入修改意见调整脚本，或点击「确认」生成视频'
      : '输入修改指令，如：把第二页标题改成红色'

  return (
    <div style={{ height: 'calc(100vh - 61px)', display: 'flex', gap: 12, padding: 12 }}>
      <audio ref={audioRef} hidden />

      {/* 左：对话 */}
      <section className="panel" style={{ width: 360, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border-soft)', fontWeight: 600 }}>
          💬 对话创作
        </div>
        <ChatPanel
          messages={messages}
          streaming={streaming}
          inputDisabled={!!streaming || genTts}
          inputPlaceholder={inputPlaceholder}
          onSend={(t) => doEdit(t)}
          onConfirmScript={confirmScript}
          onReviseScript={() => {
            setMessages((ms) => [...ms, { id: uid(), role: 'system', kind: 'text', content: '请在下方输入修改意见' }])
          }}
        />
      </section>

      {/* 中：预览 */}
      <section style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        <Preview
          html={html}
          pages={pages}
          currentPage={currentPage}
          editMode={editMode}
          subtitleStyle={subtitleStyle}
          narrations={narrations}
          playing={playing}
          onGotoPage={(i) => { setCurrentPage(i); setPlaying(false) }}
          onToggleEditMode={setEditMode}
          onSubmitEdit={(ins) => doEdit(ins)}
          onCancelEdit={() => setEditMode(false)}
          onTogglePlay={() => { if (!html) return; setPlaying((p) => !p) }}
        />
        {pages.length > 0 && (
          <div className="panel panel-pad">
            <div className="dim" style={{ fontSize: 12, marginBottom: 8 }}>页面（可点击跳转 / 调整）</div>
            <PagesBar pages={pages} currentPage={currentPage} onGoto={(i) => { setCurrentPage(i); setPlaying(false) }} onAction={onAction} />
          </div>
        )}
      </section>

      {/* 右：工具 */}
      <section className="panel" style={{ width: 300, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-soft)' }}>
          {(['voice', 'subtitle', 'export'] as ToolTab[]).map((tab) => (
            <button
              key={tab}
              onClick={() => setToolTab(tab)}
              style={{
                flex: 1,
                padding: '12px 0',
                fontSize: 13,
                fontWeight: toolTab === tab ? 600 : 400,
                color: toolTab === tab ? 'var(--text)' : 'var(--text-muted)',
                borderBottom: toolTab === tab ? '2px solid var(--accent)' : '2px solid transparent',
                background: 'transparent',
              }}
            >
              {tab === 'voice' ? '🎙 配音' : tab === 'subtitle' ? '💬 字幕' : '📤 导出'}
            </button>
          ))}
        </div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>
          {toolTab === 'voice' && (
            <VoicePanel
              voices={voices}
              voice={voice}
              speed={speed}
              hasTts={hasTts}
              generating={genTts}
              onChange={(v, s) => { setVoice(v); setSpeed(s) }}
              onGenerate={onGenerateTts}
            />
          )}
          {toolTab === 'subtitle' && <SubtitlePanel style={subtitleStyle} onChange={setSubtitleStyle} />}
          {toolTab === 'export' && (
            <ExportPanel projectId={projectId} hasVideo={!!html} state={exportState} onExportMp4={onExportMp4} />
          )}
        </div>
      </section>
    </div>
  )
}
