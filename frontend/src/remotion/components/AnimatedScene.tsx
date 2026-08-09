import type { CSSProperties } from 'react'
import { str, toCss, pickStyle } from '../utils'
import { VideoIcon } from './SvgIcon'

/**
 * AnimatedScene - 用 CSS 动画创造场景感
 * props:
 *   icon: 主角 SVG 图标名称
 *   scene: 场景类型 float|bounce|orbit|pulse|wave
 *   count: 元素数量（默认 1）
 *   size: 元素大小（px，默认 80）
 *   speed: 动画速度 slow|normal|fast
 *   trail: 是否有拖尾/残影效果
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

const SPEEDS: Record<string, string> = { slow: '4s', normal: '2.5s', fast: '1.5s' }

export function AnimatedScene({ props, style, animStyle }: Props) {
  const icon = str(props.icon || props.emoji || 'sparkles')
  const scene = str(props.scene || 'float')
  const count = Math.min(Number(props.count) || 1, 8)
  const size = Number(props.size) || 80
  const speed = SPEEDS[str(props.speed) || 'normal'] || SPEEDS.normal
  const trail = props.trail === true
  const color = pickStyle(style, 'color') || '#fff'
  const css = { ...toCss(style), ...animStyle, overflow: 'hidden', position: 'relative' } as CSSProperties

  const items = Array.from({ length: count }, (_, i) => {
    const delay = `${(i * 0.3).toFixed(1)}s`
    const x = 10 + (i * 80) / Math.max(count - 1, 1)
    const y = 20 + Math.sin(i * 1.2) * 30

    let animation = ''
    let keyframes = ''

    if (scene === 'float') {
      animation = `kmFloat ${speed} ease-in-out ${delay} infinite alternate`
      keyframes = `
        @keyframes kmFloat {
          0% { transform: translate(0, 0) rotate(0deg); }
          50% { transform: translate(${10 + i * 5}px, -${20 + i * 8}px) rotate(${5 + i * 3}deg); }
          100% { transform: translate(-${5 + i * 3}px, ${10 + i * 5}px) rotate(-${3 + i * 2}deg); }
        }
      `
    } else if (scene === 'bounce') {
      animation = `kmBounce ${speed} ease-in-out ${delay} infinite`
      keyframes = `
        @keyframes kmBounce {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-${30 + i * 10}px) scale(1.1); }
        }
      `
    } else if (scene === 'orbit') {
      const radius = 80 + i * 30
      animation = `kmOrbit${i} ${speed} linear ${delay} infinite`
      keyframes = `
        @keyframes kmOrbit${i} {
          0% { transform: rotate(0deg) translateX(${radius}px) rotate(0deg); }
          100% { transform: rotate(360deg) translateX(${radius}px) rotate(-360deg); }
        }
      `
    } else if (scene === 'pulse') {
      animation = `kmPulse ${speed} ease-in-out ${delay} infinite`
      keyframes = `
        @keyframes kmPulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.3); opacity: 0.7; }
        }
      `
    } else if (scene === 'wave') {
      animation = `kmWave ${speed} ease-in-out ${delay} infinite`
      keyframes = `
        @keyframes kmWave {
          0% { transform: translateY(0) scaleY(1); }
          25% { transform: translateY(-15px) scaleY(1.1); }
          50% { transform: translateY(0) scaleY(0.95); }
          75% { transform: translateY(10px) scaleY(1.05); }
          100% { transform: translateY(0) scaleY(1); }
        }
      `
    }

    return (
      <div key={i}>
        <style>{keyframes}</style>
        <div
          style={{
            position: 'absolute',
            left: `${x}%`,
            top: `${y}%`,
            width: size,
            height: size,
            animation,
            filter: trail ? `drop-shadow(0 0 ${size / 4}px currentColor)` : 'none',
            zIndex: count - i,
          }}
        >
          <VideoIcon name={icon} size={size} color={color} />
        </div>
      </div>
    )
  })

  return (
    <div style={css}>
      {items}
      {/* 底部装饰光晕 */}
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: '50%',
          transform: 'translateX(-50%)',
          width: '60%',
          height: '30%',
          background: `radial-gradient(ellipse, ${color}10, transparent)`,
          pointerEvents: 'none',
        }}
      />
    </div>
  )
}
