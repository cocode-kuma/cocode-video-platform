import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import Preview from '../components/Preview'
import PagesBar from '../components/PagesBar'
import VoicePanel from '../components/VoicePanel'
import SubtitlePanel from '../components/SubtitlePanel'
import ExportPanel from '../components/ExportPanel'
import VersionPanel from '../components/VersionPanel'
import AgentComposer from '../components/agent/AgentComposer'
import AgentIcon from '../components/agent/AgentIcon'
import AgentThread from '../components/agent/AgentThread'
import ProjectRail from '../components/agent/ProjectRail'
import CommandPalette, { type CommandAction } from '../components/agent/CommandPalette'
import { useAgentRun } from '../hooks/useAgentRun'
import {
  DEFAULT_SUBTITLE, generateTTS, getProject, getVoices, pageAction,
  streamExportMp4, undoProject, updateProject,
} from '../api/studio'
import type { AspectRatio, ChatMessage, Project, SubtitleConfig, TtsAudio, Voice } from '../api/types'
import type { ProjectDocument } from '../remotion/schema/types'

type CanvasTab = 'preview' | 'voice' | 'subtitle' | 'export' | 'history'

export default function Studio() {
  const location = useLocation()
  const navigate = useNavigate()
  const { projectId: urlProjectId } = useParams()
  const init = location.state as { topic?: string; theme?: string; aspect?: AspectRatio; template?: string; context?: string } | null

  const [projectId, setProjectId] = useState<string | undefined>(urlProjectId)
  const [topic, setTopic] = useState(init?.topic || '')
  const [theme, setTheme] = useState(init?.theme || '商务')
  const [aspect, setAspect] = useState<AspectRatio>(init?.aspect || '16:9')
  const [document, setDocument] = useState<ProjectDocument | null>(null)
  const [revision, setRevision] = useState(0)
  const [currentPage, setCurrentPage] = useState(1)
  const [editMode, setEditMode] = useState(false)
  const [voices, setVoices] = useState<Voice[]>([])
  const [voice, setVoice] = useState('mimo_default')
  const [speed, setSpeed] = useState(1)
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleConfig>(DEFAULT_SUBTITLE)
  const [audios, setAudios] = useState<TtsAudio[]>([])
  const [hasTts, setHasTts] = useState(false)
  const [generatingTts, setGeneratingTts] = useState(false)
  const [plan, setPlan] = useState('free')
  const [legacyMessages, setLegacyMessages] = useState<ChatMessage[]>([])
  const [canvasTab, setCanvasTab] = useState<CanvasTab>('preview')
  const [railCollapsed, setRailCollapsed] = useState(() => localStorage.getItem('km:rail') === 'collapsed')
  const [canvasCollapsed, setCanvasCollapsed] = useState(false)
  const [mobileTab, setMobileTab] = useState<'agent' | 'canvas'>('agent')
  const [commandOpen, setCommandOpen] = useState(false)
  const [exportState, setExportState] = useState<{ active: boolean; percent: number; message: string; url?: string; filename?: string } | null>(null)
  const startedRef = useRef(false)
  const readyRef = useRef(false)

  const pages = useMemo(() => document?.pages || [], [document])
  const audioMap = useMemo(() => Object.fromEntries(audios.map((audio) => [audio.index, audio.url])), [audios])
  const title = document?.meta.title || topic || '未命名视频'

  const applyProject = useCallback((project: Project) => {
    setProjectId(project.id)
    setTopic(project.topic || '')
    setTheme(project.theme || '商务')
    setDocument(project.document || null)
    if (project.document?.meta.aspect) setAspect(project.document.meta.aspect)
    setRevision(project.revision || 0)
    setVoice(project.voice || 'mimo_default')
    setSpeed(project.speed || 1)
    if (project.subtitle_style && 'color' in project.subtitle_style) setSubtitleStyle(project.subtitle_style as SubtitleConfig)
    setHasTts(project.has_tts)
    setPlan(project.plan || 'free')
    setLegacyMessages(Array.isArray(project.messages) ? project.messages : [])
  }, [])

  const onAgentProjectUpdated = useCallback((payload: Record<string, any>) => {
    if (payload.document) setDocument(payload.document as ProjectDocument)
    if (typeof payload.revision === 'number') setRevision(payload.revision)
    const pageId = String(payload.pageId || '')
    if (pageId && payload.document) {
      const page = (payload.document as ProjectDocument).pages.find((item) => item.id === pageId)
      if (page) setCurrentPage(page.index)
    } else if (pageId && document) {
      const page = document.pages.find((item) => item.id === pageId)
      if (page) setCurrentPage(page.index)
    }
    setCanvasTab('preview')
    setMobileTab('canvas')
  }, [document])

  const agent = useAgentRun({
    projectId, aspect, theme, template: init?.template, context: init?.context,
    onProjectCreated: (id) => {
      setProjectId(id)
      if (urlProjectId !== id) navigate(`/studio/${id}`, { replace: true })
    },
    onProjectUpdated: onAgentProjectUpdated,
  })

  useEffect(() => { getVoices().then(setVoices).catch(() => undefined) }, [])

  useEffect(() => {
    if (!urlProjectId) {
      setProjectId(undefined)
      setDocument(null)
      setRevision(0)
      setCurrentPage(1)
      setTopic(init?.topic || '')
      setLegacyMessages([])
      setTheme(init?.theme || '商务')
      setAspect(init?.aspect || '16:9')
      startedRef.current = false
      readyRef.current = true
      return
    }
    readyRef.current = false
    getProject(urlProjectId).then((project) => {
      applyProject(project)
      readyRef.current = true
    }).catch(() => navigate('/studio', { replace: true }))
  }, [applyProject, init?.aspect, init?.theme, init?.topic, navigate, urlProjectId])

  useEffect(() => {
    if (startedRef.current || urlProjectId || !init?.topic) return
    startedRef.current = true
    void agent.send(init.topic).catch(() => { startedRef.current = false })
  }, [agent, init?.topic, urlProjectId])

  useEffect(() => {
    localStorage.setItem('km:rail', railCollapsed ? 'collapsed' : 'open')
  }, [railCollapsed])

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setCommandOpen((value) => !value)
      }
      if (event.key === 'Escape') setCommandOpen(false)
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  useEffect(() => {
    if (!projectId || !readyRef.current) return
    const timer = window.setTimeout(() => {
      updateProject(projectId, {
        title, topic, voice, speed, subtitle_style: subtitleStyle, has_tts: hasTts,
      }).catch(() => undefined)
    }, 700)
    return () => window.clearTimeout(timer)
  }, [hasTts, projectId, speed, subtitleStyle, title, topic, voice])

  const send = async (message: string) => {
    if (!topic) setTopic(message)
    await agent.send(message)
  }

  const submitElementEdit = async (instruction: string, pageId?: string, elementId?: string) => {
    const target = elementId
      ? `请调用 editElement 修改 pageId=${pageId}、elementId=${elementId}。修改要求：${instruction}。当前 expectedRevision=${revision}。修改后调用 previewVideo 定位 pageId=${pageId}。`
      : `请调用 editPage 修改 pageId=${pageId}。修改要求：${instruction}。当前 expectedRevision=${revision}。修改后调用 previewVideo。`
    setEditMode(false)
    setMobileTab('agent')
    await send(target)
  }

  const handlePageAction = async (action: 'delete' | 'move' | 'duplicate', index: number, target?: number) => {
    if (!projectId) return
    if (action === 'delete') {
      const page = pages[index - 1]
      if (page && window.confirm(`确定删除第 ${index} 页？`)) await send(`请调用 removePage 删除 pageId=${page.id}，expectedRevision=${revision}，然后预览视频。`)
      return
    }
    if (action === 'move') {
      const page = pages[index - 1]
      const after = target && target > 1 ? pages[target - 2] : undefined
      if (page) await send(`请调用 reorderPages，把 pageId=${page.id} 移动到 ${after ? `afterPageId=${after.id}` : '视频最前面'}，expectedRevision=${revision}，然后预览。`)
      return
    }
    const result = await pageAction(projectId, action, index, target)
    if (result.ok && result.project) applyProject(result.project)
  }

  const handleUndo = async () => {
    if (!projectId) return
    try { applyProject(await undoProject(projectId)) } catch { /* 无可撤销版本 */ }
  }

  const generateVoice = async () => {
    if (!projectId) return
    setGeneratingTts(true)
    try {
      const result = await generateTTS(projectId, voice, speed)
      setAudios(result.audios)
      setHasTts(true)
    } finally { setGeneratingTts(false) }
  }

  const exportMp4 = async () => {
    if (!projectId) return
    setExportState({ active: true, percent: 0, message: '准备中…' })
    await streamExportMp4(projectId, (event) => {
      if (event.type === 'progress') setExportState({ active: true, percent: event.percent, message: event.message })
      else if (event.type === 'done') setExportState({ active: false, percent: 100, message: '导出完成', url: event.url, filename: event.filename })
      else if (event.type === 'error') setExportState({ active: false, percent: 0, message: `失败：${event.message}` })
    }).catch((cause) => setExportState({ active: false, percent: 0, message: `失败：${String(cause)}` }))
  }

  const busy = !!agent.activeRun && ['queued', 'running'].includes(agent.activeRun.status)
  const waiting = agent.activeRun?.status === 'waiting'
  const commandActions = useMemo<CommandAction[]>(() => [
    { id: 'new', label: '新建视频', hint: 'N', run: () => navigate('/studio') },
    { id: 'projects', label: railCollapsed ? '展开项目栏' : '收起项目栏', run: () => setRailCollapsed((value) => !value) },
    { id: 'preview', label: '打开视频预览', run: () => { setCanvasCollapsed(false); setCanvasTab('preview'); setMobileTab('canvas') } },
    { id: 'voice', label: '打开配音设置', run: () => { setCanvasCollapsed(false); setCanvasTab('voice'); setMobileTab('canvas') } },
    { id: 'subtitle', label: '打开字幕设置', run: () => { setCanvasCollapsed(false); setCanvasTab('subtitle'); setMobileTab('canvas') } },
    { id: 'history', label: '打开版本历史', run: () => { setCanvasCollapsed(false); setCanvasTab('history'); setMobileTab('canvas') } },
    { id: 'export', label: '打开导出面板', run: () => { setCanvasCollapsed(false); setCanvasTab('export'); setMobileTab('canvas') } },
  ], [navigate, railCollapsed])

  return (
    <div className="studio-v15">
      <ProjectRail projectId={projectId} title={title} pages={pages} currentPage={currentPage} collapsed={railCollapsed} onToggle={() => setRailCollapsed((value) => !value)} onGotoPage={setCurrentPage} onOpenHistory={() => { setCanvasTab('history'); setCanvasCollapsed(false); setMobileTab('canvas') }} />

      <main className={`agent-workspace ${mobileTab === 'agent' ? 'is-mobile-active' : ''}`}>
        <header className="workspace-header">
          <div><strong>{title}</strong><span className={`connection-dot connection-dot--${agent.connection}`} /> <small>{agent.connection === 'live' ? 'Agent 已连接' : agent.connection === 'offline' ? '正在重连' : `revision ${revision}`}</small></div>
          <div className="workspace-actions">
            <button className="command-trigger" onClick={() => setCommandOpen(true)} title="快速操作"><span>⌘K</span></button>
            <button onClick={handleUndo} disabled={!document || busy} title="撤销"><span>↶</span>撤销</button>
            <button onClick={() => { setCanvasCollapsed(false); setCanvasTab('preview'); setMobileTab('canvas') }}><AgentIcon name="play" size={16} />预览</button>
            <button className="is-primary" disabled={!document || busy} onClick={() => send(`请调用 exportVideo 导出当前视频，格式 mp4，分辨率 ${plan === 'pro' ? '1080p' : '720p'}。`)}>导出</button>
          </div>
        </header>
        <AgentThread runs={agent.runs} events={agent.events} progress={agent.progress} legacyMessages={legacyMessages} legacyProject={projectId && topic ? { title, topic } : undefined} onRespond={agent.respond} onRetry={agent.retry} />
        {agent.error && <div className="workspace-error">{agent.error}</div>}
        <AgentComposer busy={busy} waiting={waiting} onSend={send} onCancel={agent.cancel} />
      </main>

      <aside className={`canvas-workspace ${canvasCollapsed ? 'is-collapsed' : ''} ${mobileTab === 'canvas' ? 'is-mobile-active' : ''}`}>
        <header className="canvas-header">
          <nav>
            {(['preview', 'voice', 'subtitle', 'export', 'history'] as CanvasTab[]).map((tab) => <button key={tab} className={canvasTab === tab ? 'is-active' : ''} onClick={() => setCanvasTab(tab)}>{tab === 'preview' ? '预览' : tab === 'voice' ? '配音' : tab === 'subtitle' ? '字幕' : tab === 'export' ? '导出' : '历史'}</button>)}
          </nav>
          <button className="canvas-collapse" onClick={() => setCanvasCollapsed((value) => !value)} title={canvasCollapsed ? '展开画布' : '收起画布'}><AgentIcon name="panel" size={17} /></button>
        </header>
        {!canvasCollapsed && <div className="canvas-body">
          {canvasTab === 'preview' && <>
            <div className="canvas-preview"><Preview document={document} audioUrls={audioMap} subtitleStyle={subtitleStyle} currentPage={currentPage} editMode={editMode} onGotoPage={setCurrentPage} onToggleEditMode={setEditMode} onSubmitEdit={submitElementEdit} onCancelEdit={() => setEditMode(false)} /></div>
            {!!pages.length && <div className="canvas-pages"><PagesBar pages={pages} currentPage={currentPage} onGoto={setCurrentPage} onAction={handlePageAction} /></div>}
          </>}
          {canvasTab === 'voice' && <VoicePanel voices={voices} voice={voice} speed={speed} hasTts={hasTts} generating={generatingTts} onChange={(nextVoice, nextSpeed) => { setVoice(nextVoice); setSpeed(nextSpeed) }} onGenerate={generateVoice} />}
          {canvasTab === 'subtitle' && <SubtitlePanel style={subtitleStyle} onChange={setSubtitleStyle} />}
          {canvasTab === 'export' && <ExportPanel projectId={projectId} hasVideo={!!document} plan={plan} state={exportState} onExportMp4={exportMp4} />}
          {canvasTab === 'history' && <VersionPanel projectId={projectId} onRestored={applyProject} />}
        </div>}
      </aside>

      <nav className="studio-mobile-nav"><button className={mobileTab === 'agent' ? 'is-active' : ''} onClick={() => setMobileTab('agent')}><AgentIcon name="spark" size={16} />Agent</button><button className={mobileTab === 'canvas' ? 'is-active' : ''} onClick={() => setMobileTab('canvas')}><AgentIcon name="play" size={16} />预览</button></nav>
      <CommandPalette open={commandOpen} actions={commandActions} onClose={() => setCommandOpen(false)} />
    </div>
  )
}
