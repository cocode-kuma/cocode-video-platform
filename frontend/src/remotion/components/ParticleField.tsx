import type { CSSProperties } from 'react'
import { random } from 'remotion'
import { str, toCss } from '../utils'

/**
 * ParticleField - 动态粒子/星星背景
 * props:
 *   count: 粒子数量（默认 20）
 *   color: 粒子颜色（默认白色）
 *   size: 粒子大小范围 [min, max]（默认 [2, 6]）
 *   speed: 动画速度 slow|normal|fast
 *   shape: 形状 circle|star|sparkle
 *   direction: 运动方向 up|down|random
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

const SPEEDS: Record<string, [number, number]> = { slow: [6, 10], normal: [3, 6], fast: [1.5, 3] }

export function ParticleField({ props, style, animStyle }: Props) {
  const count = Math.min(Number(props.count) || 20, 50)
  const particleColor = str(props.color || '#fff')
  const [durMin, durMax] = SPEEDS[str(props.speed) || 'normal'] || SPEEDS.normal
  const shape = str(props.shape || 'sparkle')
  const direction = str(props.direction || 'up')
  const css = { ...toCss(style), ...animStyle, overflow: 'hidden', position: 'relative' } as CSSProperties

  const particles = Array.from({ length: count }, (_, i) => {
    const seeded = (key: string) => random(`particle-${i}-${key}`)
    const x = seeded('x') * 100
    const startY = direction === 'up' ? 100 + seeded('start') * 20 : -20 - seeded('start') * 20
    const endY = direction === 'up' ? -20 - seeded('end') * 20 : 100 + seeded('end') * 20
    const size = 2 + seeded('size') * 6
    const delay = `${(seeded('delay') * 5).toFixed(1)}s`
    const duration = `${(durMin + seeded('duration') * (durMax - durMin)).toFixed(1)}s`
    const opacity = 0.3 + seeded('opacity') * 0.7
    const driftMid = seeded('drift-mid') * 20 - 10
    const driftEnd = seeded('drift-end') * 20 - 10

    const keyframes = `
      @keyframes kmParticle${i} {
        0% { transform: translate(0, ${startY}vh) scale(0); opacity: 0; }
        10% { opacity: ${opacity}; transform: translate(0, ${startY * 0.9}vh) scale(1); }
        90% { opacity: ${opacity}; transform: translate(${driftMid}px, ${endY * 0.1}vh) scale(1); }
        100% { transform: translate(${driftEnd}px, ${endY}vh) scale(0); opacity: 0; }
      }
    `

    let shapeStyle: CSSProperties = {}
    if (shape === 'circle') {
      shapeStyle = { borderRadius: '50%' }
    } else if (shape === 'star') {
      shapeStyle = { clipPath: 'polygon(50% 0%, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%)' }
    } else {
      shapeStyle = { borderRadius: '50%', boxShadow: `0 0 ${size * 2}px ${particleColor}` }
    }

    return (
      <div key={i}>
        <style>{keyframes}</style>
        <div
          style={{
            position: 'absolute',
            left: `${x}%`,
            top: 0,
            width: size,
            height: size,
            background: particleColor,
            animation: `kmParticle${i} ${duration} ${delay} infinite`,
            ...shapeStyle,
          }}
        />
      </div>
    )
  })

  return <div style={css}>{particles}</div>
}
