import { useEffect, useMemo, useRef } from 'react'
import type { AgentEvent, AgentRun, ChatMessage } from '../../api/types'
import AgentIcon from './AgentIcon'
import MarkdownMessage from './MarkdownMessage'
import ToolCallCard from './ToolCallCard'

interface Props {
  runs: AgentRun[]
  events: Record<string, AgentEvent[]>
  progress: Record<string, Record<string, any>>
  legacyMessages?: ChatMessage[]
  legacyProject?: { title: string; topic: string }
  onRespond: (callId: string, action: string, value?: unknown) => Promise<void> | void
  onRetry: (runId: string) => Promise<void> | void
}

const BOTTOM_THRESHOLD = 72

export default function AgentThread({ runs, events, progress, legacyMessages = [], legacyProject, onRespond, onRetry }: Props) {
  const threadRef = useRef<HTMLDivElement>(null)
  const endRef = useRef<HTMLDivElement>(null)
  const followsBottomRef = useRef(true)
  const restoredLegacy: ChatMessage[] = !runs.length && !legacyMessages.length && legacyProject?.topic ? [
    { id: 'legacy-topic', role: 'user', kind: 'text', content: legacyProject.topic },
    {
      id: 'legacy-summary', role: 'assistant', kind: 'text',
      content: `> 历史项目恢复\n\n旧版本没有保存逐条对话，已从项目数据恢复创作主题。视频「${legacyProject.title}」的内容仍然完整，可以继续在下方对话修改。`,
    },
  ] : []
  const visibleLegacy = [...legacyMessages, ...restoredLegacy].filter((message) => message.content && message.kind !== 'status')
  const signature = [
    visibleLegacy.map((message) => `${message.id}:${message.content.length}`).join(','),
    runs.map((run) => `${run.id}:${run.status}:${run.tool_calls.map((tool) => tool.status).join(',')}`).join('|'),
    Object.values(events).flat()
      .filter((event) => event.type !== 'export_progress' && event.type !== 'heartbeat')
      .map((event) => `${event.run_id}:${event.seq}:${event.type}`).join('|'),
  ].join('::')

  useEffect(() => {
    if (followsBottomRef.current) {
      endRef.current?.scrollIntoView({ block: 'end' })
    }
  }, [signature])

  const handleScroll = () => {
    const thread = threadRef.current
    if (!thread) return
    followsBottomRef.current = thread.scrollHeight - thread.scrollTop - thread.clientHeight <= BOTTOM_THRESHOLD
  }

  const scrollToEdge = (edge: 'top' | 'bottom') => {
    const thread = threadRef.current
    if (!thread) return
    followsBottomRef.current = edge === 'bottom'
    thread.scrollTo({ top: edge === 'top' ? 0 : thread.scrollHeight, behavior: 'smooth' })
  }

  const hasConversation = runs.length > 0 || visibleLegacy.length > 0

  return (
    <div className={`agent-thread-shell${hasConversation ? ' has-conversation' : ''}`}>
      <div ref={threadRef} className={`agent-thread${hasConversation ? '' : ' agent-thread--welcome'}`} aria-live="polite" onScroll={handleScroll}>
        {!hasConversation && <AgentWelcome />}
        {visibleLegacy.map((message, index) => <LegacyMessage key={message.id || `legacy-${index}`} message={message} />)}
        {runs.map((run) => <RunBlock key={run.id} run={run} events={events[run.id] || []} progress={progress} onRespond={onRespond} onRetry={onRetry} />)}
        <div ref={endRef} />
      </div>
      {hasConversation && (
        <nav className="agent-scroll-jumps" aria-label="对话滚动快捷操作">
          <button type="button" onClick={() => scrollToEdge('top')} aria-label="回到对话顶部" title="回到顶部">↑</button>
          <button type="button" onClick={() => scrollToEdge('bottom')} aria-label="回到对话底部" title="回到底部">↓</button>
        </nav>
      )}
    </div>
  )
}

function LegacyMessage({ message }: { message: ChatMessage }) {
  if (message.role === 'system') return <div className="agent-run-notice agent-legacy-notice">{message.content}</div>
  if (message.role === 'user') {
    return <article className="agent-run agent-run--legacy"><div className="agent-message agent-message--user"><div>{message.content}</div></div></article>
  }
  return (
    <article className="agent-run agent-run--legacy">
      <div className="agent-response">
        <div className="agent-avatar"><AgentIcon name="spark" size={15} /></div>
        <div className="agent-response__content">
          {message.kind === 'error' ? <div className="agent-run-error"><AgentIcon name="error" size={16} /><span>{message.content}</span></div> : <MarkdownMessage content={message.content} />}
        </div>
      </div>
    </article>
  )
}

function RunBlock({ run, events, progress, onRespond, onRetry }: {
  run: AgentRun
  events: AgentEvent[]
  progress: Record<string, Record<string, any>>
  onRespond: Props['onRespond']
  onRetry: Props['onRetry']
}) {
  const streamed = useMemo(() => groupStreamedText(events), [events])
  const persisted = useMemo(() => {
    const messages = Array.isArray(run.context?.messages) ? run.context.messages : []
    return messages.filter((message: any) => message.role === 'assistant' && message.content).map((message: any) => String(message.content))
  }, [run.context])
  const texts = streamed.length ? streamed : persisted
  const isStreaming = run.status === 'running' && events.at(-1)?.type === 'text_delta'

  return (
    <article className="agent-run">
      <div className="agent-message agent-message--user"><div>{run.input_message}</div></div>
      <div className="agent-response">
        <div className="agent-avatar"><AgentIcon name="spark" size={15} /></div>
        <div className="agent-response__content">
          {texts.map((text, index) => <MarkdownMessage content={text} streaming={isStreaming && index === texts.length - 1} key={`${index}-${text.slice(0, 16)}`} />)}
          {run.tool_calls.map((call) => <ToolCallCard key={call.id} call={call} progress={progress[call.id]} disabled={['succeeded', 'failed', 'cancelled'].includes(run.status)} onRespond={onRespond} />)}
          {(run.status === 'queued' || run.status === 'running') && <div className="agent-thinking"><span /><span /><span /><em>Agent 正在处理</em></div>}
          {run.status === 'failed' && <div className="agent-run-error"><AgentIcon name="error" size={16} /><span>{run.error || '任务执行失败'}</span><button onClick={() => onRetry(run.id)}>重试任务</button></div>}
          {run.status === 'cancelled' && <div className="agent-run-notice">任务已停止</div>}
        </div>
      </div>
    </article>
  )
}

function groupStreamedText(events: AgentEvent[]) {
  const groups: string[] = []
  let current = ''
  let messageId = ''
  const flush = () => {
    if (current) groups.push(current)
    current = ''
    messageId = ''
  }
  for (const event of events) {
    if (event.type !== 'text_delta') {
      flush()
      continue
    }
    const content = String(event.payload.content || '')
    if (!content) continue
    const nextMessageId = String(event.payload.message_id || '')
    if (current && nextMessageId && messageId && nextMessageId !== messageId) flush()
    current += content
    messageId = nextMessageId || messageId
  }
  flush()
  return groups
}

function AgentWelcome() {
  return (
    <div className="agent-welcome">
      <div className="agent-welcome__symbol"><AgentIcon name="spark" size={24} /></div>
      <h1>今天想创作什么？</h1>
      <p>描述主题、受众和风格。Agent 会先理解需求，再生成大纲、画面与视频。</p>
      <div className="agent-welcome__hints"><span>产品介绍</span><span>知识讲解</span><span>文章转视频</span></div>
    </div>
  )
}
