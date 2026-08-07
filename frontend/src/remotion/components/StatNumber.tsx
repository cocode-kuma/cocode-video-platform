import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function StatNumber({ props, style, animStyle }: Props) {
  const color = pickStyle(style, 'color') || '#fff'
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#6366f1'
  const fontSize = pickNum(style, 'fontSize', 'font-size') || 72
  const fontWeight = pickNum(style, 'fontWeight', 'font-weight') || 900
  const letterSpacing = pickStyle(style, 'letterSpacing', 'letter-spacing')
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    textAlign: 'center',
    padding: '32px 24px',
  } as CSSProperties

  return (
    <div style={css}>
      {/* 数字容器 */}
      <div
        style={{
          position: 'relative',
          display: 'inline-block',
          padding: '16px 32px',
        }}
      >
        {/* 背景光晕 */}
        <div
          style={{
            position: 'absolute',
            inset: -20,
            background: `radial-gradient(circle, ${accent}15, transparent 70%)`,
            borderRadius: '50%',
            zIndex: 0,
          }}
        />
        {/* 数字 */}
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            fontSize,
            fontWeight,
            lineHeight: 1,
            color,
            letterSpacing: letterSpacing || '-0.03em',
            textShadow: `0 0 40px ${accent}60`,
          }}
        >
          {str(props.value)}
        </div>
      </div>
      {/* 标签 */}
      {props.label ? (
        <div
          style={{
            fontSize: 20,
            fontWeight: 500,
            marginTop: 12,
            opacity: 0.9,
            color,
            letterSpacing: '0.05em',
            textTransform: 'uppercase',
          }}
        >
          {str(props.label)}
        </div>
      ) : null}
      {/* 来源 */}
      {props.source ? (
        <div
          style={{
            fontSize: 14,
            marginTop: 8,
            opacity: 0.5,
            color,
            fontStyle: 'italic',
          }}
        >
          {str(props.source)}
        </div>
      ) : null}
      {/* 底部装饰 */}
      <div
        style={{
          width: 48,
          height: 3,
          background: accent,
          borderRadius: 2,
          marginTop: 16,
        }}
      />
    </div>
  )
}
