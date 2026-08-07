import type { CSSProperties } from 'react'
import { str, toCss } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function ComparisonTable({ props, style, animStyle }: Props) {
  const columns = (Array.isArray(props.columns) ? props.columns : []).map((c) => str(c))
  const rows = (Array.isArray(props.rows) ? props.rows : []) as unknown[][]
  const accent = (style.accentColor as string) || '#6366f1'
  const css = { ...toCss(style), ...animStyle, color: (style.color as string) || '#fff' } as CSSProperties

  return (
    <div style={{ ...css, display: 'flex', flexDirection: 'column', height: '100%' }}>
      {props.title ? <div style={{ fontSize: 26, fontWeight: 600, marginBottom: 16 }}>{str(props.title)}</div> : null}
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 18 }}>
        <thead>
          <tr>
            {columns.map((c, i) => (
              <th
                key={i}
                style={{
                  textAlign: i === 0 ? 'left' : 'center',
                  padding: '12px 14px',
                  borderBottom: `2px solid ${accent}`,
                  color: accent,
                  fontWeight: 700,
                }}
              >
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, ri) => (
            <tr key={ri} style={{ borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
              {(Array.isArray(row) ? row : []).map((cell, ci) => (
                <td key={ci} style={{ padding: '11px 14px', textAlign: ci === 0 ? 'left' : 'center', opacity: ci === 0 ? 1 : 0.85 }}>
                  {str(typeof cell === 'object' && cell !== null && 'text' in cell ? (cell as { text: unknown }).text : cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
