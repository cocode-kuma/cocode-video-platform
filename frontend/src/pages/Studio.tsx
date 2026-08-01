import { useEffect, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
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

let _uid = 0
const uid = () => `m${++_uid}`

type ToolTab = 'voice' | 'subtitle' | 'export'

export default function Studio() {
  const location = useLocation()
  const initState = location.state as { topic?: string; theme?: ThemeKey; projectId?: string } | null

  const [projectId, setProjectId] = useState<string | undefined>(initState?.projectId)
  const [topic, setTopic] = useState(initState?.topic || '')
  const [theme] = useState<ThemeKey>(initState?.theme || '商务')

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

  const streamRef = useRef({ kind: '', text: '' })
  const streamTimer = useRef<number | null>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const startedRef = useRef(false)
  const saveRef = useRef(false)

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

  // 加载已有项目
  useEffect(() => {
    if (!initState?.projectId) return
    getProject(initState.projectId).then((p) => {
      setProjectId(p.id)
      setTopic(p.topic)
      setHtml(p.html)
      const sc = (p.script as ScriptData) || null
      if (sc?.pages) {
        setScript(sc)
        setPages(sc.pages)
      }
      if (p.voice) setVoice(p.voice)
      if (p.speed) setSpeed(p.speed)
      if (p.subtitle_style && (p.subtitle_style as SubtitleStyle).color) {
        setSubtitleStyle(p.subtitle_style as SubtitleStyle)
      }
      setHasTts(p.has_tts)
      setMessages([
        { id: uid(), role: 'assistant', kind: 'text', content: `已打开「${p.title}」。你可以继续对话修改，或直接点选画面编辑。` },
      ])
    })
  }, [initState?.projectId])

  // 自动开始脚本生成
  useEffect(() => {
    if (startedRef.current) return
    if (initState?.topic && !initState?.projectId) {
      startedRef.current = true
      startScript(initState.topic)
    }
  }, [initState?.topic, initState?.projectId])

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
    const sid = uid()
    setMessages((ms) => [
      ...ms,
      { id: uid(), role: 'user', kind: 'text', content: feedback ? `修改意见：${feedback}` : t },
      { id: sid, role: 'assistant', kind: 'status', content: 'script' },
    ])
    beginStream('script')
    try {
      let doneScript: ScriptData | null = null
      let donePid: string | undefined
      await streamScript({ topic: t, feedback, theme, projectId }, (e) => {
        if (e.type === 'delta') onDelta(e.content)
        else if (e.type === 'done') { doneScript = e.script || null; donePid = e.project_id }
      })
      endStream()
      const sc = doneScript as ScriptData | null
      if (sc) {
        setScript(sc)
        setPages(sc.pages)
        if (donePid) setProjectId(donePid)
        setMessages((ms) =>
          ms
            .filter((m) => m.kind !== 'script')
            .map((m) => (m.id === sid ? { ...m, kind: 'script', content: '脚本已生成，请确认', script: sc } : m)),
        )
      }
    } catch (err: any) {
      endStream()
      setMessages((ms) => [...ms, { id: uid(), role: 'assistant', kind: 'error', content: String(err.message || err) }])
    }
  }

  // ---------- 确认脚本 -> 生成 HTML ----------
  async function confirmScript() {
    if (!script) return
    const sid = uid()
    setMessages((ms) => [
      ...ms,
      { id: uid(), role: 'user', kind: 'text', content: '确认脚本，开始生成视频' },
      { id: sid, role: 'assistant', kind: 'status', content: 'html' },
    ])
    beginStream('html')
    try {
      let doneHtml = ''
      let donePid: string | undefined
      await streamHtml({ script, theme, projectId }, (e) => {
        if (e.type === 'delta') onDelta(e.content)
        else if (e.type === 'done') { doneHtml = e.html || ''; donePid = e.project_id }
      })
      endStream()
      if (doneHtml) {
        setHtml(doneHtml)
        setCurrentPage(1)
        if (donePid) setProjectId(donePid)
        setMessages((ms) =>
          ms.map((m) => (m.id === sid ? { ...m, kind: 'text', content: '视频已生成 ✓ 你可以点选画面或对话修改，右侧可配音与导出。' } : m)),
        )
        setToolTab('voice')
      }
    } catch (err: any) {
      endStream()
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
        if (e.type === 'delta') onDelta(e.content)
        else if (e.type === 'done') doneHtml = e.html || ''
      })
      endStream()
      if (doneHtml) {
        setHtml(doneHtml)
        setMessages((ms) => ms.map((m) => (m.id === sid ? { ...m, kind: 'text', content: '已应用修改 ✓' } : m)))
      }
    } catch (err: any) {
      endStream()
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
    if (!saveRef.current) { saveRef.current = true; return }
    const t = setTimeout(() => {
      updateProject(projectId, {
        title: script?.title || topic || '未命名视频',
        topic,
        script: script || undefined,
        html: html || undefined,
        voice,
        speed,
        subtitle_style: subtitleStyle,
        has_tts: hasTts,
      }).catch(() => {})
    }, 800)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, script, html, voice, speed, subtitleStyle, hasTts])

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
