import { useEffect, useMemo, useState } from 'react'
import type { AgentToolCall } from '../../api/types'
import AgentIcon from './AgentIcon'

const META: Record<string, { label: string; description: string }> = {
  askUser: { label: '需要你的信息', description: 'Agent 在继续之前需要确认一些细节' },
  generateOutline: { label: '生成视频大纲', description: '规划视频结构与每一段的表达目标' },
  generateDocument: { label: '生成视频工程', description: '创建画面、内容、动画、旁白与字幕' },
  editPage: { label: '修改页面', description: '更新指定页面并保留其他内容' },
  editElement: { label: '修改元素', description: '精确更新画面中的一个元素' },
  addPage: { label: '添加页面', description: '在视频中插入新页面' },
  removePage: { label: '删除页面', description: '从视频中移除指定页面' },
  reorderPages: { label: '调整页面顺序', description: '重新安排视频叙事顺序' },
  previewVideo: { label: '更新预览', description: '定位并播放当前视频版本' },
  exportVideo: { label: '导出视频', description: '渲染 MP4 并生成下载文件' },
  suggestImprovement: { label: '改进建议', description: '发现可以继续提升的内容与画面' },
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
  const [outline, setOutline] = useState<any[]>(() => call.result?.sections || [])
  const [selected, setSelected] = useState<string[]>([])
  const meta = META[call.name] || { label: call.name, description: 'Agent 工具调用' }

  useEffect(() => {
    if (call.status === 'succeeded' || call.status === 'rejected') setOpen(false)
    if (call.status === 'waiting') setOpen(true)
  }, [call.status])

  useEffect(() => setOutline(call.result?.sections || []), [call.result])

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
          {call.name === 'generateOutline' && Array.isArray(outline) && outline.length > 0 && (
            <div className="agent-outline">
              {outline.map((section, index) => (
                <div className="agent-outline__item" key={section.id || index}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <input value={section.title || ''} disabled={call.status !== 'waiting'} onChange={(event) => setOutline((items) => items.map((item, i) => i === index ? { ...item, title: event.target.value } : item))} />
                  <small>{section.purpose}</small>
                </div>
              ))}
              {call.status === 'waiting' && <div className="agent-decision__actions"><button className="agent-secondary" onClick={() => setRevision(revision ? '' : '请说明需要怎样调整')}>提出修改</button><button className="agent-primary" disabled={submitting || disabled} onClick={() => submit('confirm', { ...call.result, sections: outline })}>确认并生成</button></div>}
              {call.status === 'waiting' && revision && <div className="agent-inline-input"><input autoFocus value={revision === '请说明需要怎样调整' ? '' : revision} onChange={(event) => setRevision(event.target.value)} placeholder="例如：增加一页竞品对比" /><button disabled={!revision || revision === '请说明需要怎样调整'} onClick={() => submit('revise', revision)}>提交修改</button></div>}
            </div>
          )}
          {call.name === 'suggestImprovement' && Array.isArray(call.result?.suggestions) && (
            <div className="agent-suggestions">
              {call.result.suggestions.map((item: any) => <label key={item.id}><input type="checkbox" checked={selected.includes(item.id)} onChange={() => setSelected((items) => items.includes(item.id) ? items.filter((id) => id !== item.id) : [...items, item.id])} /><span><strong>{item.title}</strong><small>{item.reason}</small></span></label>)}
              {call.status === 'waiting' && <div className="agent-decision__actions"><button className="agent-secondary" onClick={() => submit('ignore', [])}>暂时忽略</button><button className="agent-primary" disabled={!selected.length || submitting} onClick={() => submit('accept', selected)}>采纳所选建议</button></div>}
            </div>
          )}
          {call.name === 'exportVideo' && (progress || call.result?.percent) && <ExportProgress data={progress || call.result} />}
          {call.status === 'failed' && <div className="agent-tool__error">{call.error || '工具执行失败'}</div>}
          {!['askUser', 'generateOutline', 'suggestImprovement', 'exportVideo'].includes(call.name) && <ResultSummary call={call} />}
        </div>
      )}
    </section>
  )
}

function summary(call: AgentToolCall) {
  if (call.name === 'editElement') return `${call.args.pageId || ''} · ${call.args.elementId || ''}`
  if (['editPage', 'removePage', 'reorderPages', 'previewVideo'].includes(call.name)) return String(call.args.pageId || '')
  if (call.name === 'addPage') return String(call.args.pageBrief || '')
  if (call.name === 'generateOutline') return String(call.args.topic || call.result?.title || '')
  if (call.name === 'exportVideo') return String(call.args.resolution || '自动分辨率')
  return ''
}

function ResultSummary({ call }: { call: AgentToolCall }) {
  const revision = call.result?.revision
  return <div className="agent-result"><span>{call.status === 'running' ? 'Agent 正在执行此操作…' : call.status === 'waiting' ? '等待继续' : '操作已写入项目'}</span>{revision !== undefined && <code>revision {revision}</code>}</div>
}

function ExportProgress({ data }: { data: Record<string, any> }) {
  const percent = Number(data.percent || 0)
  return <div className="agent-export"><div><span>{data.message || '正在渲染视频…'}</span><strong>{percent}%</strong></div><div className="agent-export__track"><i style={{ transform: `scaleX(${percent / 100})` }} /></div>{data.url && <a className="agent-primary" href={data.url} download={data.filename || 'video.mp4'}>下载视频</a>}</div>
}
