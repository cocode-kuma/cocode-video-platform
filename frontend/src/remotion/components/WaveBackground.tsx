import type { CSSProperties } from 'react'
import { str, toCss } from '../utils'

/**
 * WaveBackground - 动态波浪背景
 * props:
 *   layers: 波浪层数（1-3，默认 2）
 *   color1: 第一层颜色
 *   color2: 第二层颜色
 *   color3: 第三层颜色
 *   speed: 动画速度 slow|normal|fast
 *   amplitude: 波浪振幅（px，默认 30）
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

const SPEEDS: Record<string, string> = { slow: '12s', normal: '8s', fast: '5s' }

export function WaveBackground({ props, style, animStyle }: Props) {
  const layers = Math.min(Number(props.layers) || 2, 3)
  const color1 = str(props.color1 || '#6366f180')
  const color2 = str(props.color2 || '#8b5cf660')
  const color3 = str(props.color3 || '#a78bfa40')
  const speed = SPEEDS[str(props.speed) || 'normal'] || SPEEDS.normal
  const amplitude = Number(props.amplitude) || 30
  const colors = [color1, color2, color3]
  const css = { ...toCss(style), ...animStyle, overflow: 'hidden', position: 'relative' } as CSSProperties

  return (
    <div style={css}>
      {Array.from({ length: layers }, (_, i) => {
        const keyframes = `
          @keyframes kmWave${i} {
            0% { transform: translateX(0) translateY(0); }
            50% { transform: translateX(-25%) translateY(${amplitude * (i % 2 === 0 ? 1 : -1)}px); }
            100% { transform: translateX(-50%) translateY(0); }
          }
        `
        return (
          <div key={i}>
            <style>{keyframes}</style>
            <div
              style={{
                position: 'absolute',
                bottom: `${-20 + i * 15}%`,
                left: '-50%',
                width: '200%',
                height: '60%',
                background: `linear-gradient(90deg, transparent, ${colors[i]}, transparent, ${colors[i]}, transparent)`,
                borderRadius: '40% 40% 0 0',
                animation: `kmWave${i} ${speed} ${i * 0.5}s ease-in-out infinite`,
                opacity: 0.6 + i * 0.1,
              }}
            />
          </div>
        )
      })}
    </div>
  )
}
