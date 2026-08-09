import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function BigTitle({ props, style, animStyle }: Props) {
  const text = str(props.text).trim()
  const subtitle = str(props.subtitle).trim()

  // 旧版本会把不认识的装饰组件降级为空 BigTitle。空标题不应只留下装饰线。
  if (!text && !subtitle) return <></>

  const color = pickStyle(style, 'color') || '#fff'
  const accent = pickStyle(style, 'accentColor', 'accent-color') || '#6366f1'
  const fontSize = pickNum(style, 'fontSize', 'font-size') || 56
  const letterSpacing = pickStyle(style, 'letterSpacing', 'letter-spacing')
  const fontWeight = pickNum(style, 'fontWeight', 'font-weight') || 900
  const textShadow = pickStyle(style, 'textShadow', 'text-shadow')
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
          fontSize,
          fontWeight,
          lineHeight: 1.15,
          color,
          letterSpacing: letterSpacing || '-0.02em',
          textShadow: textShadow || `0 2px 20px ${accent}40`,
        }}
      >
        {text}
      </div>
      {/* 副标题 */}
      {subtitle ? (
        <div
          style={{
            fontSize: fontSize * 0.38,
            fontWeight: 400,
            opacity: 0.8,
            marginTop: 16,
            color,
            maxWidth: '80%',
            lineHeight: 1.5,
          }}
        >
          {subtitle}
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
