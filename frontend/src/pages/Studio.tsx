import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import ChatPanel from '../components/ChatPanel'
import Preview from '../components/Preview'
import PagesBar from '../components/PagesBar'
import VoicePanel from '../components/VoicePanel'
import SubtitlePanel from '../components/SubtitlePanel'
import ExportPanel from '../components/ExportPanel'
import VersionPanel from '../components/VersionPanel'
import {
  DEFAULT_SUBTITLE,
  generateTTS,
  getVoices,
  getProject,
  pageAction,
  streamDoc,
  streamDocEdit,
  streamExportMp4,
  undoProject,
  updateProject,
} from '../api/studio'
import type { AspectRatio, ChatMessage, Project, SubtitleConfig, TtsAudio, Voice } from '../api/types'
import type { ProjectDocument } from '../remotion/schema/types'

const _seed = Math.random().toString(36).slice(2, 8)
let _uid = 0
const uid = () => `m${_seed}${++_uid}`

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
  const initState = location.state as { topic?: string; theme?: string; aspect?: AspectRatio; template?: string; context?: string } | null

  const [projectId, setProjectId] = useState<string | undefined>(urlPid)
  const [topic, setTopic] = useState(initState?.topic || '')
  const [theme] = useState(initState?.theme || '商务')
  const aspect: AspectRatio = initState?.aspect || '16:9'
  const templateHint: string | undefined = initState?.template
  const context: string | undefined = initState?.context

  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [document, setDocument] = useState<ProjectDocument | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [editMode, setEditMode] = useState(false)
  const [streaming, setStreaming] = useState<{ kind: string; text: string } | null>(null)
  const [voices, setVoices] = useState<Voice[]>([])
  const [voice, setVoice] = useState('mimo_default')
  const [speed, setSpeed] = useState(1.0)
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleConfig>(DEFAULT_SUBTITLE)
  const [audios, setAudios] = useState<TtsAudio[]>([])
  const [hasTts, setHasTts] = useState(false)
  const [genTts, setGenTts] = useState(false)
  const [plan, setPlan] = useState('free')
  const [toolTab, setToolTab] = useState<'voice' | 'subtitle' | 'export' | 'history'>('voice')
  const [exportState, setExportState] = useState<{ active: boolean; percent: number; message: string; url?: string; filename?: string } | null>(null)
  const [status, setStatus] = useState('idle')

  const streamRef = useRef({ kind: '', text: '' })
  const streamTimer = useRef<number | null>(null)
  const startedRef = useRef(false)
  const loadedRef = useRef<string | null>(null)
  const readyRef = useRef(false)

  const pages = useMemo(() => document?.pages ?? [], [document])
  const audioMap = useMemo(() => {
    const m: Record<number, string> = {}
    audios.forEach((a) => (m[a.index] = a.url))
    return m
  }, [audios])

  useEffect(() => {
    getVoices().then(setVoices).catch(() => {})
  }, [])

  function adoptProject(pid: string | undefined) {
    if (!pid) return
    setProjectId(pid)
    loadedRef.current = pid
    readyRef.current = true
    if (urlPid !== pid) navigate(`/studio/${pid}`, { replace: true })
  }

  // 按 URL 加载已有项目
  useEffect(() => {
    if (!urlPid) return
    if (loadedRef.current === urlPid) return
    loadedRef.current = urlPid
    readyRef.current = false
    getProject(urlPid).then((p) => {
      setProjectId(p.id)
      setTopic(p.topic)
      if (p.document) setDocument(p.document)
      if (p.voice) setVoice(p.voice)
      if (p.speed) setSpeed(p.speed)
      if (p.subtitle_style && (p.subtitle_style as SubtitleConfig).color) {
        setSubtitleStyle(p.subtitle_style as SubtitleConfig)
      }
      setHasTts(p.has_tts)
      setPlan(p.plan || 'free')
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

  // 首次自动开跑（无 URL 项目 + 来自首页 topic）
  useEffect(() => {
    if (startedRef.current) return
    if (initState?.topic && !urlPid) {
      startedRef.current = true
      startDoc(initState.topic)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initState?.topic, urlPid])

  // 刷新重连：后端仍在生成时轮询 status
  useEffect(() => {
    if (!projectId) return
    if (streaming) return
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

  // ---------- 文档生成 ----------
  async function startDoc(t: string) {
    setTopic(t)
    setStatus('generating_doc')
    const sid = uid()
    setMessages((ms) => [
      ...ms,
      { id: uid(), role: 'user', kind: 'text', content: t },
      { id: sid, role: 'assistant', kind: 'status', content: 'doc' },
    ])
    beginStream('doc')
    try {
      let doneDoc: ProjectDocument | null = null
      await streamDoc({ topic: t, aspect, theme, template: templateHint, context, projectId }, (e) => {
        if (e.type === 'started') adoptProject(e.project_id)
        else if (e.type === 'delta') onDelta(e.content)
        else if (e.type === 'done') doneDoc = e.document || null
      })
      endStream()
      setStatus('idle')
      if (doneDoc) {
        setDocument(doneDoc)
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

  // ---------- 增量修改（对话 / 点选） ----------
  async function doEdit(instruction: string, pageId?: string, elementId?: string) {
    if (!document) {
      startDoc(instruction)
      return
    }
    if (!projectId) return
    setStatus('generating_edit')
    const sid = uid()
    setMessages((ms) => [
      ...ms,
      { id: uid(), role: 'user', kind: 'text', content: instruction },
      { id: sid, role: 'assistant', kind: 'status', content: 'edit' },
    ])
    beginStream('edit')
    try {
      let doneDoc: ProjectDocument | null = null
      await streamDocEdit({ projectId, instruction, pageId, elementId }, (e) => {
        if (e.type === 'delta') onDelta(e.content)
        else if (e.type === 'done') doneDoc = e.document || null
      })
      endStream()
      setStatus('idle')
      if (doneDoc) {
        setDocument(doneDoc)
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
        const pageCount = res.project.document?.pages?.length || 1
        if (currentPage > pageCount) setCurrentPage(1)
        setMessages((ms) => [...ms, { id: uid(), role: 'system', kind: 'text', content: `已${action === 'delete' ? '删除' : action === 'move' ? '调整顺序' : '复制'}第 ${index} 页` }])
      }
    } catch {
      /* ignore */
    }
  }

  function applyProject(p: Project) {
    if (p.document) setDocument(p.document)
    setPlan(p.plan || 'free')
  }

  // ---------- 撤销 ----------
  async function onUndo() {
    if (!projectId) return
    try {
      const p = await undoProject(projectId)
      applyProject(p)
      setMessages((ms) => [...ms, { id: uid(), role: 'system', kind: 'text', content: '已撤销上一步' }])
    } catch {
      /* ignore */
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
        title: document?.meta?.title || topic || '未命名视频',
        topic,
        voice,
        speed,
        subtitle_style: subtitleStyle,
        has_tts: hasTts,
        messages: serializeMessages(messages),
      }
      if (!generating) {
        payload.document = document || undefined
      }
      updateProject(projectId, payload).catch(() => {})
    }, 800)
    return () => window.clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, document, voice, speed, subtitleStyle, hasTts, messages, status])

  const inputPlaceholder = !document
    ? '输入视频主题开始创作…'
    : '输入修改指令，如：把第二页标题改成红色 / 删除第三页 / 加一页讲数据'

  return (
    <div style={{ height: 'calc(100vh - 61px)', display: 'flex', gap: 12, padding: 12 }}>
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
        />
      </section>

      {/* 中：预览 */}
      <section style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
        <Preview
          document={document}
          audioUrls={audioMap}
          subtitleStyle={subtitleStyle}
          currentPage={currentPage}
          editMode={editMode}
          onGotoPage={(i) => setCurrentPage(i)}
          onToggleEditMode={setEditMode}
          onSubmitEdit={(ins, pageId, elementId) => doEdit(ins, pageId, elementId)}
          onCancelEdit={() => setEditMode(false)}
        />
        {pages.length > 0 && (
          <div className="panel panel-pad">
            <div className="spread" style={{ marginBottom: 8 }}>
              <span className="dim" style={{ fontSize: 12 }}>页面（可点击跳转 / 调整）</span>
              <button className="btn btn-ghost btn-sm" onClick={onUndo} disabled={!document || !!streaming}>
                ↶ 撤销
              </button>
            </div>
            <PagesBar pages={pages} currentPage={currentPage} onGoto={(i) => setCurrentPage(i)} onAction={onAction} />
          </div>
        )}
      </section>

      {/* 右：工具 */}
      <section className="panel" style={{ width: 300, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-soft)' }}>
          {(['voice', 'subtitle', 'export', 'history'] as const).map((tab) => (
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
              {tab === 'voice' ? '🎙 配音' : tab === 'subtitle' ? '💬 字幕' : tab === 'export' ? '📤 导出' : '📜 历史'}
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
            <ExportPanel projectId={projectId} hasVideo={!!document} plan={plan} state={exportState} onExportMp4={onExportMp4} />
          )}
          {toolTab === 'history' && <VersionPanel projectId={projectId} onRestored={applyProject} />}
        </div>
      </section>
    </div>
  )
}
