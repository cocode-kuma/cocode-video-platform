import type { CSSProperties } from 'react'
import { str, num, toCss, pickStyle, pickNum } from '../utils'

/**
 * ProgressRing - 环形进度动画
 * props:
 *   value: 进度值 0-100
 *   label: 中心文字
 *   size: 环大小（px，默认 120）
 *   strokeWidth: 线条宽度（默认 8）
 *   color: 进度条颜色
 *   bgColor: 背景环颜色
 *   animated: 是否有旋转动画
 */
interface Props {
  props: Record<string, unknown>
  style: Record<string, string | number>
  animStyle: CSSProperties
}

export function ProgressRing({ props, style, animStyle }: Props) {
  const value = Math.min(100, Math.max(0, num(props.value || 0)))
  const label = str(props.label || `${value}%`)
  const size = Number(props.size) || 120
  const strokeWidth = Number(props.strokeWidth) || 8
  const color = pickStyle(style, 'ringColor', 'ring-color') || str(props.color || '#6366f1')
  const bgColor = pickStyle(style, 'bgColor', 'bg-color') || str(props.bgColor || '#ffffff20')
  const animated = props.animated !== false
  const textColor = pickStyle(style, 'color') || '#fff'
  const css = {
    ...toCss(style),
    ...animStyle,
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  } as CSSProperties

  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (value / 100) * circumference

  return (
    <div style={css}>
      <style>{`
        @keyframes kmRingDraw {
          from { stroke-dashoffset: ${circumference}; }
          to { stroke-dashoffset: ${offset}; }
        }
        @keyframes kmRingRotate {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
      `}</style>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
          {/* 背景环 */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={bgColor}
            strokeWidth={strokeWidth}
          />
          {/* 进度环 */}
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={color}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            style={{
              animation: animated ? `kmRingDraw 1.5s ease-out forwards` : undefined,
              filter: `drop-shadow(0 0 6px ${color})`,
            }}
          />
        </svg>
        {/* 中心文字 */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: size * 0.22,
            fontWeight: 700,
            color: textColor,
          }}
        >
          {label}
        </div>
      </div>
    </div>
  )
}
