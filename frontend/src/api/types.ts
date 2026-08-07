// 全局类型定义（V1.0：以 ProjectDocument 为主数据）

export type {
  ProjectDocument,
  Page as DocPage,
  Element as DocElement,
  SubtitleConfig,
  SubtitlePosition,
  AspectRatio,
  ComponentType,
  EnterAnimation,
} from '../remotion/schema/types'

import type { ProjectDocument, SubtitleConfig } from '../remotion/schema/types'

export interface Voice {
  id: string
  name: string
  desc: string
}

export interface TtsAudio {
  index: number
  url: string
  duration: number
}

export interface Project {
  id: string
  title: string
  topic: string
  theme: string
  document: ProjectDocument | null
  voice: string
  speed: number
  has_tts: boolean
  subtitle_style: SubtitleConfig | Record<string, never>
  status: string
  messages: ChatMessage[]
  user_id: string
  plan: string
  quota_used: number
  created_at: string
  updated_at: string
}

export type SSEEvent =
  | { type: 'started'; project_id: string }
  | { type: 'delta'; content: string }
  | { type: 'done'; project_id?: string; document?: ProjectDocument; url?: string; filename?: string; percent?: number; message?: string }
  | { type: 'progress'; stage: string; message: string; percent: number; url?: string; filename?: string }
  | { type: 'error'; message: string }
  | { type: 'ok' }

export type ThemeKey = '商务' | '科技' | '生活' | '美食' | '旅行'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  kind: 'text' | 'status' | 'error'
  content: string
  streaming?: boolean
}
