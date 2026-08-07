import type { DocPage } from '../api/types'

interface Props {
  pages: DocPage[]
  currentPage: number
  onGoto: (index: number) => void
  onAction: (action: 'delete' | 'move' | 'duplicate', index: number, target?: number) => void
}

function pageLabel(p: DocPage): string {
  for (const el of p.elements || []) {
    const pr = el.props || {}
    const cand = pr.text ?? pr.title ?? pr.value ?? pr.caption
    if (cand) return String(cand)
  }
  return `第 ${p.index} 页`
}

export default function PagesBar({ pages, currentPage, onGoto, onAction }: Props) {
  if (pages.length === 0) return null
  return (
    <div style={{ display: 'flex', gap: 8, overflowX: 'auto', padding: '4px 0' }}>
      {pages.map((p, i) => {
        const active = p.index === currentPage
        return (
          <div
            key={p.id || i}
            onClick={() => onGoto(p.index)}
            className="km-fade"
            style={{
              flexShrink: 0,
              width: 150,
              padding: 10,
              borderRadius: 10,
              cursor: 'pointer',
              background: active ? 'var(--accent-soft)' : 'var(--surface-2)',
              border: `1px solid ${active ? 'var(--accent)' : 'var(--border)'}`,
              transition: 'all .15s',
            }}
          >
            <div className="spread" style={{ marginBottom: 4 }}>
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: active ? 'var(--accent)' : 'var(--text-dim)',
                }}
              >
                P{p.index}
              </span>
              <div className="row gap-4">
                <IconBtn title="左移" onClick={(e) => { e.stopPropagation(); onAction('move', p.index, p.index - 1) }} disabled={i === 0}>
                  ‹
                </IconBtn>
                <IconBtn title="右移" onClick={(e) => { e.stopPropagation(); onAction('move', p.index, p.index + 1) }} disabled={i === pages.length - 1}>
                  ›
                </IconBtn>
                <IconBtn title="复制" onClick={(e) => { e.stopPropagation(); onAction('duplicate', p.index) }}>
                  ⧉
                </IconBtn>
                <IconBtn title="删除" danger onClick={(e) => { e.stopPropagation(); if (confirm(`删除第 ${p.index} 页？`)) onAction('delete', p.index) }}>
                  ✕
                </IconBtn>
              </div>
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {pageLabel(p)}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function IconBtn({
  children,
  onClick,
  disabled,
  danger,
  title,
}: {
  children: React.ReactNode
  onClick: (e: React.MouseEvent) => void
  disabled?: boolean
  danger?: boolean
  title?: string
}) {
  return (
    <button
      title={title}
      disabled={disabled}
      onClick={onClick}
      style={{
        width: 20,
        height: 20,
        borderRadius: 5,
        fontSize: 12,
        display: 'grid',
        placeItems: 'center',
        background: 'transparent',
        color: disabled ? 'var(--text-dim)' : danger ? 'var(--danger)' : 'var(--text-muted)',
        opacity: disabled ? 0.4 : 1,
        cursor: disabled ? 'not-allowed' : 'pointer',
      }}
    >
      {children}
    </button>
  )
}
