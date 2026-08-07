import type { CSSProperties } from 'react'
import { str, toCss } from '../utils'

/**
 * TextReveal - 逐字/逐行动画文字
 * props:
 *   text: 要显示的文字
 *   mode: 动画模式 char|word|line|typewriter
 *   speed: 每个元素的动画间隔（帧数，默认 3）
 *   stagger: 是否错峰出场
 *   glow: 发光效果颜色（可选）
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function TextReveal({ props, style, animStyle }: Props) {
  const text = str(props.text || '')
  const mode = str(props.mode || 'char')
  const speed = Number(props.speed) || 3
  const stagger = props.stagger !== false
  const glow = str(props.glow || '')
  const color = (style.color as string) || '#fff'
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexWrap: 'wrap',
    justifyContent: 'center',
    alignItems: 'center',
    padding: '32px',
    gap: mode === 'word' ? '12px' : '2px',
  } as CSSProperties

  let elements: string[] = []
  if (mode === 'char') {
    elements = text.split('')
  } else if (mode === 'word') {
    elements = text.split(/\s+/)
  } else if (mode === 'line') {
    elements = text.split('\n')
  } else {
    // typewriter - treat as single block with cursor
    elements = [text]
  }

  return (
    <div style={css}>
      {elements.map((el, i) => {
        const delay = stagger ? i * speed : 0
        const keyframes = `
          @keyframes kmTextReveal${i} {
            0% { opacity: 0; transform: translateY(20px) scale(0.8); filter: blur(4px); }
            100% { opacity: 1; transform: translateY(0) scale(1); filter: blur(0); }
          }
          @keyframes kmTypewriter {
            0%, 100% { border-right-color: ${color}; }
            50% { border-right-color: transparent; }
          }
        `

        const isTypewriter = mode === 'typewriter'

        return (
          <div key={i} style={{ display: 'inline-block' }}>
            <style>{keyframes}</style>
            <span
              style={{
                display: 'inline-block',
                fontSize: style.fontSize || 32,
                fontWeight: (style.fontWeight as number) || 700,
                color,
                animation: isTypewriter
                  ? undefined
                  : `kmTextReveal${i} 0.5s ${delay}ms both`,
                textShadow: glow ? `0 0 20px ${glow}, 0 0 40px ${glow}50` : 'none',
                letterSpacing: mode === 'char' ? '0.05em' : '0.02em',
                ...(isTypewriter
                  ? {
                      borderRight: '3px solid',
                      borderColor: color,
                      animation: `kmTypewriter 1s step-end infinite`,
                      paddingRight: 4,
                    }
                  : {}),
              }}
            >
              {el}
            </span>
          </div>
        )
      })}
    </div>
  )
}
