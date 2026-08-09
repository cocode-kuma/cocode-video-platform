/** V1.0 ProjectDocument 类型定义 — AI 与 Remotion 渲染的唯一真相源 */

export type AspectRatio = '16:9' | '9:16' | '1:1'

/** AI 输出的样式对象：camelCase 属性名 + CSS 值（数字/字符串） */
export type StyleObject = Record<string, string | number>

export const COMPONENT_TYPES = [
  // 文字类
  'BigTitle', 'BulletList', 'Quote', 'TextCard', 'IconHeader', 'NumberedList', 'Callout',
  // 数据类
  'StatNumber', 'BarChart', 'LineChart', 'PieChart', 'ProgressBar', 'ProgressRing', 'ComparisonTable',
  // 展示类
  'IconCards', 'ImageDisplay', 'Timeline', 'CarouselCards', 'FeatureGrid', 'TagCloud',
  // 布局类
  'TwoColumn', 'FullBleedBg', 'CardGrid', 'Dashboard', 'Divider',
  // 动画/装饰类
  'AnimatedScene', 'ParticleField', 'TextReveal', 'WaveBackground',
] as const

export type ComponentType = (typeof COMPONENT_TYPES)[number]

export const ENTER_ANIMATIONS = [
  'fadeIn', 'slideUp', 'slideLeft', 'slideRight',
  'scaleIn', 'zoomIn', 'rotateIn', 'blurIn', 'flipIn',
  'bounceIn', 'typewriter', 'none',
] as const

export type EnterAnimation = (typeof ENTER_ANIMATIONS)[number]

export interface Layout {
  x: number
  y: number
  w: number
  h: number
}

export interface ElementAnimation {
  enter: EnterAnimation
  delayFrames?: number
  durationFrames?: number
}

export interface Element {
  id: string
  type: ComponentType
  props: Record<string, unknown>
  style: StyleObject
  animation?: ElementAnimation
  layout: Layout
}

export interface Page {
  id: string
  index: number
  durationSec: number
  background: StyleObject
  elements: Element[]
  narration: string
  subtitle: string
}

export type SubtitlePosition = 'bottom' | 'center' | 'top'

export interface SubtitleConfig {
  enabled: boolean
  font: string
  color: string
  size: number
  position: SubtitlePosition
  background: string
  /** 双语字幕：将含换行的 subtitle 文本按主/副两行渲染。 */
  dual?: boolean
}

export interface ProjectMeta {
  title: string
  topic: string
  aspect: AspectRatio
  fps: number
  width: number
  height: number
  themeId?: string
}

export interface ProjectDocument {
  version: 1
  meta: ProjectMeta
  pages: Page[]
}

export const ASPECT_DIMENSIONS: Record<AspectRatio, { width: number; height: number }> = {
  '16:9': { width: 1280, height: 720 },
  '9:16': { width: 720, height: 1280 },
  '1:1': { width: 1080, height: 1080 },
}
