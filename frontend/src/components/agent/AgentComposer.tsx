import { useEffect, useRef, useState } from 'react'
import AgentIcon from './AgentIcon'

interface Props {
  busy: boolean
  waiting: boolean
  onSend: (message: string) => Promise<void> | void
  onCancel: () => Promise<void> | void
}

export default function AgentComposer({ busy, waiting, onSend, onCancel }: Props) {
  const [value, setValue] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key === '/') inputRef.current?.focus()
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [])

  const send = async () => {
    const message = value.trim()
    if (!message || busy || waiting || submitting) return
    setSubmitting(true)
    try { await onSend(message); setValue('') } finally { setSubmitting(false) }
  }

  return (
    <div className="agent-composer-wrap">
      {waiting && <div className="agent-composer-hint">请先完成上方等待中的操作</div>}
      <div className="agent-composer">
        <textarea
          ref={inputRef} value={value} rows={1}
          disabled={busy || waiting || submitting}
          placeholder={waiting ? '等待你的确认…' : busy ? 'Agent 正在工作…' : '描述视频或输入修改指令'}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void send() }
          }}
        />
        <div className="agent-composer__footer">
          <span>Enter 发送 · Shift + Enter 换行</span>
          {busy ? <button className="agent-stop" onClick={onCancel} aria-label="停止 Agent"><AgentIcon name="stop" size={16} /></button> : <button className="agent-send" disabled={!value.trim() || submitting || waiting} onClick={send} aria-label="发送"><AgentIcon name="send" size={17} /></button>}
        </div>
      </div>
    </div>
  )
}
