import type { CSSProperties } from 'react'
import { str, toCss, pickStyle } from '../utils'
import { VideoIcon } from './SvgIcon'

/**
 * FeatureGrid - 功能/特性网格（带图标 + 标题 + 描述）
 * props:
 *   columns: 列数（2-4，默认 3）
 *   items: [{ icon, title, desc }]
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

interface FeatureItem {
  icon?: string
  title?: string
  desc?: string
}

export function FeatureGrid({ props, style, animStyle }: Props) {
  const items = (props.items as FeatureItem[]) || []
  const columns = items.length <= 1 ? 1 : items.length === 2 || items.length === 4 ? 2 : 3
  const color = pickStyle(style, 'color') || '#fff'
  const accent = str(props.accentColor || '#6366f1')
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'grid',
    gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
    gap: 16,
    padding: 16,
  } as CSSProperties

  return (
    <div style={css}>
      {items.map((item, i) => (
        <div key={i} style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          textAlign: 'center',
          gap: 10,
          padding: '20px 12px',
          borderRadius: 12,
          background: 'rgba(255,255,255,0.05)',
          border: `1px solid ${accent}20`,
        }}>
          <div style={{
              width: 56,
              height: 56,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 14,
              background: `${accent}15`,
            }}><VideoIcon name={item.icon} label={item.title} size={32} color={accent} /></div>
          {item.title && (
            <div style={{ fontSize: 18, fontWeight: 700, color }}>{item.title}</div>
          )}
          {item.desc && (
            <div style={{ fontSize: 14, color, opacity: 0.7, lineHeight: 1.5 }}>{item.desc}</div>
          )}
        </div>
      ))}
    </div>
  )
}
