import type { CSSProperties } from 'react'
import { str, toCss, pickStyle, pickNum } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function Quote({ props, style, animStyle }: Props) {
  const color = pickStyle(style, 'color') || '#fff'
  const accent = pickStyle(style, 'accentColor', 'accent-color') || 'rgba(255,255,255,0.4)'
  const fontSize = pickNum(style, 'fontSize', 'font-size') || 24
  const fontStyle = pickStyle(style, 'fontStyle', 'font-style') || 'italic'
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    borderLeft: `4px solid ${accent}`,
    paddingLeft: 24,
    color,
  } as CSSProperties
  return (
    <blockquote style={css}>
      <p style={{ margin: 0, fontStyle, lineHeight: 1.5, fontSize }}>"{str(props.text)}"</p>
      {props.author ? (
        <footer style={{ marginTop: 16, fontSize: '0.6em', opacity: 0.7 }}>— {str(props.author)}</footer>
      ) : null}
    </blockquote>
  )
}
