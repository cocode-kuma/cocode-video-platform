import type { CSSProperties } from 'react'
import { str, toCss } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function BigTitle({ props, style, animStyle }: Props) {
  const color = (style.color as string) || '#fff'
  const accent = (style.accentColor as string) || '#6366f1'
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    alignItems: 'center',
    textAlign: 'center',
    padding: '40px 32px',
  } as CSSProperties

  return (
    <div style={css}>
      {/* 装饰线 */}
      <div
        style={{
          width: 60,
          height: 4,
          background: `linear-gradient(90deg, ${accent}, transparent)`,
          borderRadius: 2,
          marginBottom: 24,
        }}
      />
      {/* 主标题 */}
      <div
        style={{
          fontSize: style.fontSize || 56,
          fontWeight: 900,
          lineHeight: 1.15,
          color,
          letterSpacing: '-0.02em',
          textShadow: `0 2px 20px ${accent}40`,
        }}
      >
        {str(props.text)}
      </div>
      {/* 副标题 */}
      {props.subtitle ? (
        <div
          style={{
            fontSize: (style.fontSize as number) ? (style.fontSize as number) * 0.38 : 22,
            fontWeight: 400,
            opacity: 0.8,
            marginTop: 16,
            color,
            maxWidth: '80%',
            lineHeight: 1.5,
          }}
        >
          {str(props.subtitle)}
        </div>
      ) : null}
      {/* 底部装饰线 */}
      <div
        style={{
          width: 120,
          height: 2,
          background: `linear-gradient(90deg, transparent, ${accent}60, transparent)`,
          marginTop: 28,
        }}
      />
    </div>
  )
}
