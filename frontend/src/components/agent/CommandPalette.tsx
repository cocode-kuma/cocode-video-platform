import { useEffect, useMemo, useRef, useState } from 'react'

export interface CommandAction { id: string; label: string; hint?: string; run: () => void }

export default function CommandPalette({ open, actions, onClose }: { open: boolean; actions: CommandAction[]; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const filtered = useMemo(() => actions.filter((action) => action.label.toLowerCase().includes(query.toLowerCase())), [actions, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setActive(0)
    window.setTimeout(() => inputRef.current?.focus(), 0)
  }, [open])

  if (!open) return null
  const choose = (index: number) => {
    const action = filtered[index]
    if (!action) return
    action.run()
    onClose()
  }
  return (
    <div className="command-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="command-palette" role="dialog" aria-modal="true" aria-label="快速操作">
        <input ref={inputRef} value={query} onChange={(event) => { setQuery(event.target.value); setActive(0) }} placeholder="搜索操作…" onKeyDown={(event) => {
          if (event.key === 'Escape') onClose()
          else if (event.key === 'ArrowDown') { event.preventDefault(); setActive((value) => Math.min(value + 1, filtered.length - 1)) }
          else if (event.key === 'ArrowUp') { event.preventDefault(); setActive((value) => Math.max(value - 1, 0)) }
          else if (event.key === 'Enter') { event.preventDefault(); choose(active) }
        }} />
        <div className="command-results">
          {filtered.map((action, index) => <button key={action.id} className={index === active ? 'is-active' : ''} onMouseEnter={() => setActive(index)} onClick={() => choose(index)}><span>{action.label}</span>{action.hint && <kbd>{action.hint}</kbd>}</button>)}
          {!filtered.length && <p>没有匹配的操作</p>}
        </div>
        <footer><span>↑↓ 选择</span><span>Enter 执行</span><span>Esc 关闭</span></footer>
      </div>
    </div>
  )
}
