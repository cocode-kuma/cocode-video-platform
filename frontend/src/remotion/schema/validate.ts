import { z } from 'zod'
import type { ProjectDocument } from './types'

const styleObject = z.record(z.union([z.string(), z.number()]))

const layoutSchema = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
  w: z.number().min(1).max(100),
  h: z.number().min(1).max(100),
})

const animationSchema = z.object({
  enter: z.enum(['fadeIn', 'slideUp', 'slideLeft', 'scaleIn', 'none']),
  delayFrames: z.number().optional(),
  durationFrames: z.number().optional(),
})

const elementSchema = z.object({
  id: z.string().min(1),
  type: z.enum([
    // 文字类
    'BigTitle',
    'BulletList',
    'Quote',
    // 数据类
    'StatNumber',
    'BarChart',
    'LineChart',
    'PieChart',
    'ProgressBar',
    'ComparisonTable',
    // 展示类
    'IconCards',
    'ImageDisplay',
    'Timeline',
    'CarouselCards',
    // 布局类
    'TwoColumn',
    'FullBleedBg',
    'CardGrid',
    'Dashboard',
  ]),
  props: z.record(z.unknown()),
  style: styleObject,
  animation: animationSchema.optional(),
  layout: layoutSchema,
})

const pageSchema = z.object({
  id: z.string().min(1),
  index: z.number().int().positive(),
  durationSec: z.number().positive(),
  background: styleObject,
  elements: z.array(elementSchema).min(1),
  narration: z.string(),
  subtitle: z.string(),
})

export const projectDocumentSchema = z.object({
  version: z.literal(1),
  meta: z.object({
    title: z.string(),
    topic: z.string(),
    aspect: z.enum(['16:9', '9:16', '1:1']),
    fps: z.number().int().positive(),
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    themeId: z.string().optional(),
  }),
  pages: z.array(pageSchema).min(1),
})

export function validateDocument(data: unknown): ProjectDocument {
  return projectDocumentSchema.parse(data) as ProjectDocument
}

export function safeValidateDocument(data: unknown): { ok: true; data: ProjectDocument } | { ok: false; error: string } {
  const r = projectDocumentSchema.safeParse(data)
  if (r.success) return { ok: true, data: r.data as ProjectDocument }
  return { ok: false, error: r.error.message }
}
