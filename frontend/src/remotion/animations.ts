import { interpolate, spring, useCurrentFrame, useVideoConfig } from 'remotion'
import type { CSSProperties } from 'react'
import type { ElementAnimation, EnterAnimation } from './schema/types'

export function useEnterAnimation(anim?: ElementAnimation): CSSProperties {
  const frame = useCurrentFrame()
  const { fps } = useVideoConfig()
  const delay = anim?.delayFrames ?? 0
  const dur = anim?.durationFrames ?? Math.round(fps * 0.6)
  const enter = anim?.enter ?? 'fadeIn'
  const f = frame - delay

  if (f < 0 || enter === 'none') {
    if (enter === 'none') return {}
    return { opacity: 0 }
  }

  const progress = spring({ frame: f, fps, config: { damping: 14, stiffness: 120 } })
  const linear = interpolate(f, [0, dur], [0, 1], { extrapolateRight: 'clamp' })

  switch (enter) {
    case 'fadeIn':
      return { opacity: linear }
    case 'slideUp':
      return { opacity: linear, transform: `translateY(${interpolate(progress, [0, 1], [40, 0])}px)` }
    case 'slideLeft':
      return { opacity: linear, transform: `translateX(${interpolate(progress, [0, 1], [60, 0])}px)` }
    case 'scaleIn':
      return {
        opacity: linear,
        transform: `scale(${interpolate(progress, [0, 1], [0.85, 1])})`,
      }
    default:
      return { opacity: linear }
  }
}

export function animationLabel(a: EnterAnimation): string {
  const map: Record<EnterAnimation, string> = {
    fadeIn: '淡入',
    slideUp: '上滑',
    slideLeft: '左滑',
    scaleIn: '缩放',
    none: '无',
  }
  return map[a]
}
