import type { CSSProperties } from 'react'

/** AI 输出的样式值，允许 CSS 字符串（渐变、阴影等）和数字 */
export type StyleValue = string | number

/** AI 输出的样式对象，camelCase 属性名 + CSS 值 */
export type StyleObject = Record<string, StyleValue>

/**
 * 把 AI 的 style 对象转成 React inline style。
 * 保留 camelCase（React 要求），过滤无效属性。
 */
export function toCss(style: StyleObject): CSSProperties {
  const out: Record<string, StyleValue> = {}
  const skip = new Set(['id', 'type', 'index'])
  for (const [k, v] of Object.entries(style)) {
    if (skip.has(k) || v == null || v === '') continue
    out[k] = v
  }
  return out as CSSProperties
}

/** 从 style 对象取值，支持 camelCase 和 kebab-case 两种写法 */
export function pickStyle(style: Record<string, unknown>, ...keys: string[]): string | undefined {
  for (const k of keys) {
    const v = style[k]
    if (typeof v === 'string' && v) return v
    const camel = k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
    const v2 = style[camel]
    if (typeof v2 === 'string' && v2) return v2
  }
  return undefined
}

/** 从 style 对象取数字值 */
export function pickNum(style: Record<string, unknown>, ...keys: string[]): number | undefined {
  for (const k of keys) {
    const v = style[k]
    if (typeof v === 'number') return v
    const camel = k.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase())
    const v2 = style[camel]
    if (typeof v2 === 'number') return v2
  }
  return undefined
}

/** 合并 AI style + 组件默认样式（AI 样式优先） */
export function mergeStyle(
  aiStyle: Record<string, unknown>,
  defaults: CSSProperties,
): CSSProperties {
  return { ...defaults, ...toCss(aiStyle as StyleObject) }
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

const EMOJI_RE = /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u{FE0F}|\u{200D}/gu

/** 旧项目可见文字去除 emoji；icon/emoji 字段保留给 SvgIcon 做兼容映射。 */
export function sanitizeVisualProps(props: Record<string, unknown>): Record<string, unknown> {
  const clean = (value: unknown, key = ''): unknown => {
    if (Array.isArray(value)) return value.map((item) => clean(item, key))
    if (value && typeof value === 'object') {
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, clean(v, k)]))
    }
    if (typeof value === 'string' && key !== 'icon' && key !== 'emoji') {
      return value.replace(EMOJI_RE, '').replace(/\s{2,}/g, ' ').trim()
    }
    return value
  }
  return clean(props) as Record<string, unknown>
}
