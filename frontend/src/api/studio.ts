// 后端 API 客户端：流式文档生成/修改 + 项目 + TTS + 导出

import type { Project, SSEEvent, SubtitleConfig, TtsAudio, Voice } from './types'
import type { ProjectDocument } from '../remotion/schema/types'
import { streamSSE } from '../lib/sse'
import { authHeaders } from '../lib/auth'

const BASE = '/api'

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const headers = { ...(init?.headers as Record<string, string> | undefined), ...authHeaders() }
  const resp = await fetch(`${BASE}${path}`, { ...init, headers })
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
  return resp.json() as Promise<T>
}

// ---------- 流式生成 ----------
export function streamDoc(
  body: { topic: string; aspect?: string; theme?: string; context?: string; template?: string; projectId?: string; usePro?: boolean },
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
) {
  return streamSSE(`${BASE}/generate/doc`, body, onEvent, signal)
}

export function streamDocEdit(
  body: { projectId: string; instruction: string; pageId?: string; elementId?: string; usePro?: boolean },
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
) {
  return streamSSE(`${BASE}/generate/doc-edit`, body, onEvent, signal)
}

export function streamExportMp4(
  projectId: string,
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
) {
  return streamSSE(`${BASE}/export/mp4/${projectId}`, {}, onEvent, signal)
}

// ---------- 页面剪辑（即时） ----------
export async function pageAction(
  projectId: string,
  action: 'delete' | 'move' | 'duplicate',
  index: number,
  target?: number,
): Promise<{ ok: boolean; project: Project }> {
  return json(`/generate/projects/${projectId}/page-action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, index, target }),
  })
}

// ---------- 项目 CRUD ----------
export const listProjects = () => json<Project[]>(`/projects`)
export const getProject = (id: string) => json<Project>(`/projects/${id}`)
export const createProject = (title?: string, topic?: string, theme?: string) =>
  json<Project>(`/projects`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, topic, theme }),
  })
export const updateProject = (id: string, body: Partial<Record<string, unknown>>) =>
  json<Project>(`/projects/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
export const deleteProject = (id: string) =>
  json<{ ok: boolean }>(`/projects/${id}`, { method: 'DELETE' })

// ---------- 版本历史 + 撤销 ----------
export interface VersionItem {
  id: string
  label: string
  created_at: string
}
export const listVersions = (id: string) => json<VersionItem[]>(`/projects/${id}/versions`)
export const restoreVersion = (id: string, vid: string) =>
  json<Project>(`/projects/${id}/versions/${vid}/restore`, { method: 'POST' })
export const undoProject = (id: string) => json<Project>(`/projects/${id}/undo`, { method: 'POST' })

// ---------- TTS ----------
export const getVoices = () => json<Voice[]>(`/tts/voices`)
export function generateTTS(projectId: string, voice: string, speed: number) {
  const q = new URLSearchParams({ project_id: projectId, voice, speed: String(speed) })
  return json<{ audios: TtsAudio[]; voice: string; speed: number }>(`/tts?${q}`, {
    method: 'POST',
  })
}

// ---------- 文章转视频 ----------
export interface ArticleFetch {
  title: string
  text: string
  chars: number
}
export const fetchArticle = (url: string) =>
  json<ArticleFetch>(`/article/fetch`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url }),
  })

// ---------- 导出 ----------
export const exportMp4Url = (id: string) => `${BASE}/media/${id}/export.mp4`
export const exportSourceUrl = (id: string) => `${BASE}/export/source/${id}`

// ---------- 字幕样式默认值 ----------
export const DEFAULT_SUBTITLE: SubtitleConfig = {
  enabled: true,
  font: 'sans-serif',
  color: '#FFFFFF',
  size: 28,
  position: 'bottom',
  background: 'rgba(0,0,0,0.45)',
}

// ---------- 文档辅助 ----------
export function emptyDocument(topic: string, aspect: string): ProjectDocument {
  const dims = aspect === '9:16' ? { width: 720, height: 1280 } : aspect === '1:1' ? { width: 1080, height: 1080 } : { width: 1280, height: 720 }
  return {
    version: 1,
    meta: { title: topic || '未命名视频', topic, aspect: aspect as ProjectDocument['meta']['aspect'], fps: 30, ...dims },
    pages: [],
  }
}
