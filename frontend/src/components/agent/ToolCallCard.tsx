import { useEffect, useMemo, useState } from 'react'
import type { AgentToolCall } from '../../api/types'
import AgentIcon from './AgentIcon'

const META: Record<string, { label: string; description: string }> = {
  askUser: { label: '需要你的信息', description: 'Agent 在继续之前需要确认一些细节' },
  generateStoryPlan: { label: '编写故事方案', description: '提炼钩子、叙事弧、旁白节拍与情绪变化' },
  generateDirectorDocument: { label: '生成导演文档', description: '规划连续场景、镜头、焦点、声音与视觉身份' },
  editScene: { label: '导演场景修改', description: '更新视觉目标、节奏或场景转场' },
  editShot: { label: '导演镜头修改', description: '更新景别、唯一焦点、摄像机与停留' },
  compileHyperFrames: { label: '编译 HyperFrames', description: '把受影响内容编译为 HTML/CSS/GSAP' },
  previewHyperFrames: { label: '更新镜头预览', description: '定位并播放 HyperFrames 视频' },
  qualityCheck: { label: '自动质量门禁', description: '检查语义镜头、运行时、布局、动画与对比度' },
  renderVideo: { label: '创建渲染任务', description: '使用 HyperFrames 渲染 MP4' },
  cancelRender: { label: '取消渲染', description: '安全终止服务端渲染任务' },
  migrateV1Project: { label: '迁移 V1 项目', description: '显式转换为 DirectorDocument V2' },
  listHyperFramesEffects: { label: '读取动效目录', description: '选择符合叙事语义的 HyperFrames 转场与动效' },
}

interface Props {
  call: AgentToolCall
  progress?: Record<string, any>
  disabled?: boolean
  onRespond: (callId: string, action: string, value?: unknown) => Promise<void> | void
}

export default function ToolCallCard({ call, progress, disabled, onRespond }: Props) {
  const [open, setOpen] = useState(call.status !== 'succeeded')
  const [answer, setAnswer] = useState('')
  const [revision, setRevision] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [outline, setOutline] = useState<any[]>(() => call.result?.arc || [])
  const meta = META[call.name] || { label: call.name, description: 'Agent 工具调用' }

  useEffect(() => {
    if (call.status === 'succeeded' || call.status === 'rejected') setOpen(false)
    if (call.status === 'waiting') setOpen(true)
  }, [call.status])

  useEffect(() => setOutline(call.result?.arc || []), [call.result])

  const status = useMemo(() => {
    if (call.status === 'running') return { icon: 'wait' as const, text: '正在运行', tone: 'running' }
    if (call.status === 'waiting') return { icon: 'wait' as const, text: '等待你的确认', tone: 'waiting' }
    if (call.status === 'failed') return { icon: 'error' as const, text: '执行失败', tone: 'failed' }
    if (call.status === 'rejected') return { icon: 'check' as const, text: '已忽略', tone: 'muted' }
    return { icon: 'check' as const, text: '已完成', tone: 'success' }
  }, [call.status])

  const submit = async (action: string, value?: unknown) => {
    if (submitting) return
    setSubmitError('')
    setSubmitting(true)
    try {
      await onRespond(call.id, action, value)
    } catch (cause) {
      setSubmitError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <section className={`agent-tool agent-tool--${status.tone}`}>
      <button className="agent-tool__header" onClick={() => setOpen((value) => !value)} aria-expanded={open}>
        <span className="agent-tool__mark"><AgentIcon name="tool" size={16} /></span>
        <span className="agent-tool__heading"><strong>{meta.label}</strong><small>{summary(call)}</small></span>
        <span className={`agent-status agent-status--${status.tone}`}><AgentIcon name={status.icon} size={14} />{status.text}</span>
        <span className={`agent-chevron ${open ? 'is-open' : ''}`}>⌄</span>
      </button>
      {open && (
        <div className="agent-tool__body">
          <p className="agent-tool__description">{meta.description}</p>
          {call.name === 'askUser' && call.status === 'waiting' && (
            <div className="agent-decision">
              <label>{String(call.result?.question || call.args?.question || '')}</label>
              {Array.isArray(call.result?.options) && call.result.options.length > 0 && <div className="agent-options">{call.result.options.map((option: string) => <button type="button" key={option} onClick={() => { setAnswer(option); setSubmitError('') }} className={answer === option ? 'is-selected' : ''}>{option}</button>)}</div>}
              <textarea value={answer} onChange={(event) => { setAnswer(event.target.value); setSubmitError('') }} rows={3} placeholder="输入你的回答…" autoFocus />
              <button className="agent-primary" disabled={!answer.trim() || submitting || disabled} onClick={() => submit('submit', answer.trim())}>继续</button>
              {submitError && <div className="agent-tool__error" role="alert">{submitError}</div>}
            </div>
          )}
          {call.name === 'generateStoryPlan' && Array.isArray(outline) && outline.length > 0 && (
            <div className="agent-outline">
              {outline.map((section, index) => (
                <div className="agent-outline__item" key={section.id || index}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <input value={section.summary || ''} disabled={call.status !== 'waiting'} onChange={(event) => setOutline((items) => items.map((item, i) => i === index ? { ...item, summary: event.target.value } : item))} />
                  <small>{section.emotion}</small>
                </div>
              ))}
              {call.status === 'waiting' && <div className="agent-decision__actions"><button className="agent-secondary" onClick={() => setRevision(revision ? '' : '请说明需要怎样调整')}>提出修改</button><button className="agent-primary" disabled={submitting || disabled} onClick={() => submit('confirm', { ...call.result, arc: outline })}>确认并导演</button></div>}
              {call.status === 'waiting' && revision && <div className="agent-inline-input"><input autoFocus value={revision === '请说明需要怎样调整' ? '' : revision} onChange={(event) => setRevision(event.target.value)} placeholder="例如：增加一页竞品对比" /><button disabled={!revision || revision === '请说明需要怎样调整'} onClick={() => submit('revise', revision)}>提交修改</button></div>}
            </div>
          )}
          {call.name === 'renderVideo' && (progress || call.result?.progress) && <ExportProgress data={progress || call.result} />}
          {call.status === 'failed' && <div className="agent-tool__error">{call.error || '工具执行失败'}</div>}
          {!['askUser', 'generateStoryPlan', 'renderVideo'].includes(call.name) && <ResultSummary call={call} />}
        </div>
      )}
    </section>
  )
}

function summary(call: AgentToolCall) {
  if (call.name === 'editShot') return `${call.args.sceneId || ''} · ${call.args.shotId || ''}`
  if (['editScene', 'previewHyperFrames'].includes(call.name)) return String(call.args.sceneId || '')
  if (call.name === 'generateStoryPlan') return String(call.args.topic || call.result?.title || '')
  if (call.name === 'renderVideo') return String(call.args.quality || 'standard')
  return ''
}

function ResultSummary({ call }: { call: AgentToolCall }) {
  const revision = call.result?.revision
  return <div className="agent-result"><span>{call.status === 'running' ? 'Agent 正在执行此操作…' : call.status === 'waiting' ? '等待继续' : '操作已写入项目'}</span>{revision !== undefined && <code>revision {revision}</code>}</div>
}

function ExportProgress({ data }: { data: Record<string, any> }) {
  const percent = Number(data.progress || data.percent || 0)
  return <div className="agent-export"><div><span>{data.message || '正在渲染视频…'}</span><strong>{percent}%</strong></div><div className="agent-export__track"><i style={{ transform: `scaleX(${percent / 100})` }} /></div>{data.url && <a className="agent-primary" href={data.url} download={data.filename || 'video.mp4'}>下载视频</a>}</div>
}
