import { useEffect, useRef } from 'react'
import type { ChatMessage } from '../api/types'
import ScriptCard from './ScriptCard'

interface Props {
  messages: ChatMessage[]
  streaming: { kind: string; text: string } | null
  inputDisabled: boolean
  inputPlaceholder: string
  onSend: (text: string) => void
  onConfirmScript: () => void
  onReviseScript: () => void
}

export default function ChatPanel({
  messages,
  streaming,
  inputDisabled,
  inputPlaceholder,
  onSend,
  onConfirmScript,
  onReviseScript,
}: Props) {
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const scriptConfirmed = messages.some((m) => m.role === 'user' && m.content.includes('确认'))

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight
  }, [messages, streaming])

  const send = () => {
    const v = inputRef.current?.value.trim()
    if (!v || inputDisabled) return
    onSend(v)
    if (inputRef.current) inputRef.current.value = ''
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <div ref={listRef} style={{ flex: 1, overflowY: 'auto', padding: 16, display: 'flex', flexDirection: 'column', gap: 14 }}>
        {messages.map((m) => (
          <MessageBubble
            key={m.id}
            msg={m}
            onConfirmScript={onConfirmScript}
            onReviseScript={onReviseScript}
            scriptConfirmed={scriptConfirmed}
          />
        ))}
        {streaming && <StreamingBubble kind={streaming.kind} text={streaming.text} />}
      </div>

      <div style={{ padding: 12, borderTop: '1px solid var(--border-soft)', background: 'var(--surface)' }}>
        <div className="panel" style={{ padding: 6, display: 'flex', gap: 6, alignItems: 'flex-end' }}>
          <textarea
            ref={inputRef}
            placeholder={inputPlaceholder}
            disabled={inputDisabled}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            rows={1}
            className="textarea"
            style={{ border: 'none', background: 'transparent', minHeight: 40, maxHeight: 120, resize: 'none' }}
          />
          <button className="btn btn-primary btn-sm" onClick={send} disabled={inputDisabled} style={{ height: 40 }}>
            发送
          </button>
        </div>
      </div>
    </div>
  )
}

function MessageBubble({
  msg,
  onConfirmScript,
  onReviseScript,
  scriptConfirmed,
}: {
  msg: ChatMessage
  onConfirmScript: () => void
  onReviseScript: () => void
  scriptConfirmed: boolean
}) {
  if (msg.role === 'system') {
    return (
      <div style={{ textAlign: 'center', fontSize: 12, color: 'var(--text-dim)', padding: '4px 0' }}>
        {msg.content}
      </div>
    )
  }
  if (msg.kind === 'status') return null
  const isUser = msg.role === 'user'
  return (
    <div className="km-fade" style={{ display: 'flex', flexDirection: 'column', alignItems: isUser ? 'flex-end' : 'flex-start' }}>
      <div
        style={{
          maxWidth: '92%',
          padding: msg.kind === 'script' ? 0 : '10px 14px',
          borderRadius: 12,
          background: isUser ? 'var(--accent-grad)' : 'var(--surface-2)',
          color: isUser ? '#fff' : 'var(--text)',
          border: isUser ? 'none' : '1px solid var(--border)',
        }}
      >
        {msg.kind === 'script' && msg.script ? (
          <ScriptCard
            script={msg.script}
            onConfirm={onConfirmScript}
            onRevise={onReviseScript}
            confirmed={scriptConfirmed}
          />
        ) : msg.kind === 'error' ? (
          <span style={{ color: 'var(--danger)' }}>⚠ {msg.content}</span>
        ) : (
          <span style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{msg.content}</span>
        )}
      </div>
    </div>
  )
}

function StreamingBubble({ kind, text }: { kind: string; text: string }) {
  const label =
    kind === 'script' ? '正在构思脚本' : kind === 'html' ? '正在生成视频' : '正在修改'
  return (
    <div className="km-fade" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
      <div
        style={{
          padding: '12px 14px',
          borderRadius: 12,
          background: 'var(--surface-2)',
          border: '1px solid var(--border)',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <div className="typing-dots"><span /><span /><span /></div>
        <span className="muted">{label}…</span>
        {kind === 'html' && text.length > 0 && (
          <span className="dim" style={{ fontSize: 12 }}>已生成 {text.length} 字</span>
        )}
      </div>
    </div>
  )
}
