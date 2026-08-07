import type { CSSProperties } from 'react'
import type { StyleObject } from './schema/types'

export function toCss(style: StyleObject): CSSProperties {
  const out: Record<string, string | number> = {}
  for (const [k, v] of Object.entries(style)) {
    const key = k.replace(/([A-Z])/g, '-$1').toLowerCase()
    out[key] = v
  }
  return out as CSSProperties
}

export function layoutStyle(layout: { x: number; y: number; w: number; h: number }): CSSProperties {
  return {
    position: 'absolute',
    left: `${layout.x}%`,
    top: `${layout.y}%`,
    width: `${layout.w}%`,
    height: `${layout.h}%`,
    boxSizing: 'border-box',
  }
}

export function str(v: unknown, fallback = ''): string {
  return typeof v === 'string' ? v : fallback
}

export function strArr(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : []
}

export function num(v: unknown, fallback = 0): number {
  return typeof v === 'number' ? v : fallback
}
