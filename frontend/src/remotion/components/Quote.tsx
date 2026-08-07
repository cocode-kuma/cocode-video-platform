import type { CSSProperties } from 'react'
import { str, toCss } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function Quote({ props, style, animStyle }: Props) {
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'center',
    borderLeft: '4px solid rgba(255,255,255,0.4)',
    paddingLeft: 24,
  } as CSSProperties
  return (
    <blockquote style={css}>
      <p style={{ margin: 0, fontStyle: 'italic', lineHeight: 1.5 }}>"{str(props.text)}"</p>
      {props.author ? (
        <footer style={{ marginTop: 16, fontSize: '0.6em', opacity: 0.7 }}>— {str(props.author)}</footer>
      ) : null}
    </blockquote>
  )
}
