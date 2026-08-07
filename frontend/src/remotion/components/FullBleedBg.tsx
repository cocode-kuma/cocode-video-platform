import type { CSSProperties } from 'react'
import { str, toCss } from '../utils'

interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function FullBleedBg({ props, style, animStyle }: Props) {
  const overlay = str(props.overlay, 'rgba(0,0,0,0.3)')
  const css = {
    ...toCss(style),
    ...animStyle,
    position: 'absolute',
    inset: 0,
    background: overlay,
    pointerEvents: 'none',
  } as CSSProperties
  return <div style={css} />
}
