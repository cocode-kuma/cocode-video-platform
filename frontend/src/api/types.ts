// DirectorDocument V2 是主数据；下面的 V1 类型只用于旧项目读取与显式迁移。

export type {
  ProjectDocument,
  Page as DocPage,
  Element as DocElement,
  SubtitlePosition,
  AspectRatio,
  ComponentType,
  EnterAnimation,
} from '../remotion/schema/types'
export type { DirectorDocument, Scene, Shot, StoryBeat, VisualTarget, RenderTask, QualityIssue, TransitionType, MotionPreset, HyperFramesEffectCatalog } from '../director/types'

import type { DirectorDocument, SubtitleStyle } from '../director/types'
export type SubtitleConfig = SubtitleStyle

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
  document: DirectorDocument | null
  schema_version?: 2 | null
  migration?: DirectorDocument['migration']
  voice: string
  speed: number
  has_tts: boolean
  subtitle_style: SubtitleConfig | Record<string, never>
  status: string
  messages: ChatMessage[]
  user_id: string
  plan: string
  quota_used: number
  revision: number
  created_at: string
  updated_at: string
}

export type SSEEvent =
  | { type: 'started'; project_id: string }
  | { type: 'delta'; content: string }
  | { type: 'done'; project_id?: string; document?: DirectorDocument; url?: string; filename?: string; percent?: number; message?: string }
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

export type AgentRunStatus = 'queued' | 'running' | 'waiting' | 'succeeded' | 'failed' | 'cancelled'
export type AgentToolStatus = 'running' | 'waiting' | 'succeeded' | 'failed' | 'rejected'
export type AgentToolName =
  | 'askUser' | 'generateStoryPlan' | 'generateDirectorDocument' | 'editScene' | 'editShot'
  | 'compileHyperFrames' | 'previewHyperFrames' | 'qualityCheck' | 'renderVideo' | 'cancelRender' | 'migrateV1Project' | 'listHyperFramesEffects'

export interface AgentToolCall {
  id: string
  run_id: string
  seq: number
  name: AgentToolName
  status: AgentToolStatus
  args: Record<string, unknown>
  result: Record<string, any>
  response: Record<string, any>
  error: string
  created_at: string
  updated_at: string
}

export interface AgentRun {
  id: string
  project_id: string
  user_id: string
  status: AgentRunStatus
  input_message: string
  error: string
  context: Record<string, any>
  tool_calls: AgentToolCall[]
  text_events?: AgentEvent[]
  created_at: string
  updated_at: string
}

export interface AgentEvent {
  run_id: string
  seq: number
  type: 'run_started' | 'text_delta' | 'tool_started' | 'tool_waiting' | 'tool_succeeded' | 'tool_failed' | 'project_updated' | 'export_progress' | 'run_completed' | 'run_failed' | 'heartbeat'
  timestamp: string
  payload: Record<string, any>
}

export interface AgentTimelineText {
  id: string
  kind: 'user' | 'assistant' | 'notice'
  content: string
  seq: number
}
