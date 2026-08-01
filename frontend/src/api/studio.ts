// 后端 API 客户端：流式生成/修改 + 项目 + TTS + 导出

import type { Project, SSEEvent, ScriptData, SubtitleStyle, TtsAudio, Voice } from './types'
import { streamSSE } from '../lib/sse'

const BASE = '/api'

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE}${path}`, init)
  if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
  return resp.json() as Promise<T>
}

// ---------- 流式生成 ----------
export function streamScript(
  body: { topic: string; feedback?: string; theme?: string; projectId?: string; usePro?: boolean },
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
) {
  return streamSSE(`${BASE}/generate/script`, body, onEvent, signal)
}

export function streamHtml(
  body: { script: ScriptData; theme?: string; projectId?: string; usePro?: boolean },
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
) {
  return streamSSE(`${BASE}/generate/html`, body, onEvent, signal)
}

export function streamEdit(
  body: { html: string; instruction: string; selector?: string; elementHtml?: string; projectId?: string; usePro?: boolean },
  onEvent: (e: SSEEvent) => void,
  signal?: AbortSignal,
) {
  return streamSSE(`${BASE}/generate/edit`, body, onEvent, signal)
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
  return json(`${BASE}/generate/projects/${projectId}/page-action`, {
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

// ---------- TTS ----------
export const getVoices = () => json<Voice[]>(`/tts/voices`)
export function generateTTS(projectId: string, voice: string, speed: number) {
  const q = new URLSearchParams({ project_id: projectId, voice, speed: String(speed) })
  return json<{ audios: TtsAudio[]; voice: string; speed: number }>(`/tts?${q}`, {
    method: 'POST',
  })
}

// ---------- 导出 ----------
export const exportHtmlUrl = (id: string) => `${BASE}/export/html/${id}`

// ---------- 字幕样式默认值 ----------
export const DEFAULT_SUBTITLE: SubtitleStyle = {
  enabled: true,
  font: 'sans-serif',
  color: '#FFFFFF',
  size: 28,
  position: 'bottom',
  background: 'rgba(0,0,0,0.45)',
}
