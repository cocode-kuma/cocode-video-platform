// 全局类型定义

export interface Page {
  index: number
  title: string
  content: string
  narration: string
  duration?: number
}

export interface ScriptData {
  title: string
  summary?: string
  pages: Page[]
}

export interface SubtitleStyle {
  enabled: boolean
  font: string
  color: string
  size: number
  position: 'bottom' | 'center' | 'top'
  background: string
}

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
  script: ScriptData | Record<string, never>
  html: string
  voice: string
  speed: number
  has_tts: boolean
  subtitle_style: SubtitleStyle | Record<string, never>
  status: string
  messages: ChatMessage[]
  created_at: string
  updated_at: string
}

export type SSEEvent =
  | { type: 'started'; project_id: string }
  | { type: 'delta'; content: string }
  | { type: 'done'; project_id?: string; script?: ScriptData; html?: string; url?: string; filename?: string }
  | { type: 'progress'; stage: string; message: string; percent: number; url?: string; filename?: string }
  | { type: 'error'; message: string }
  | { type: 'ok' }

export type ThemeKey = '商务' | '科技' | '生活' | '美食' | '旅行'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant' | 'system'
  kind: 'text' | 'script' | 'status' | 'error'
  content: string
  script?: ScriptData
  streaming?: boolean
}
