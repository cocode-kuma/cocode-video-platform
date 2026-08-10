import { authHeaders } from '../lib/auth'
import type { AgentEvent, AgentRun } from './types'

const BASE = '/api/agent'

async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...authHeaders(), ...(init?.headers || {}) },
  })
  if (!resp.ok) {
    const data = await resp.json().catch(() => null)
    throw new Error(data?.detail || `HTTP ${resp.status}`)
  }
  return resp.json() as Promise<T>
}

export function createAgentRun(body: {
  message: string
  projectId?: string
  clientRequestId: string
  aspect?: string
  theme?: string
  template?: string
  context?: string
}) {
  return json<AgentRun>('/runs', {
    method: 'POST',
    body: JSON.stringify({
      message: body.message, project_id: body.projectId,
      client_request_id: body.clientRequestId, aspect: body.aspect || '16:9',
      theme: body.theme || '商务', template: body.template, context: body.context,
    }),
  })
}

export const getAgentRun = (id: string) => json<AgentRun>(`/runs/${id}`)
export const getLatestAgentRun = (projectId: string) => json<AgentRun | null>(`/projects/${projectId}/latest`)
export const getActiveAgentRun = (projectId: string) => json<AgentRun | null>(`/projects/${projectId}/active`)
export const getProjectAgentRuns = (projectId: string) => json<AgentRun[]>(`/projects/${projectId}/runs`)

export const respondToTool = (runId: string, callId: string, action: string, value?: unknown) =>
  json<AgentRun>(`/runs/${runId}/tool-calls/${encodeURIComponent(callId)}/response`, {
    method: 'POST', body: JSON.stringify({ action, value }),
  })

export const cancelAgentRun = (runId: string) => json<AgentRun>(`/runs/${runId}/cancel`, { method: 'POST', body: '{}' })
export const retryAgentRun = (runId: string) => json<AgentRun>(`/runs/${runId}/retry`, { method: 'POST', body: '{}' })

export async function streamAgentEvents(
  runId: string,
  afterSeq: number,
  onEvent: (event: AgentEvent) => void,
  signal?: AbortSignal,
) {
  const resp = await fetch(`${BASE}/runs/${runId}/events?after_seq=${afterSeq}`, {
    headers: authHeaders(), signal,
  })
  if (!resp.ok || !resp.body) throw new Error(`事件流连接失败：HTTP ${resp.status}`)
  const reader = resp.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) return
    buffer += decoder.decode(value, { stream: true })
    const blocks = buffer.split('\n\n')
    buffer = blocks.pop() || ''
    for (const block of blocks) {
      const line = block.split('\n').find((item) => item.startsWith('data:'))
      if (!line) continue
      const event = JSON.parse(line.slice(5).trim()) as AgentEvent
      onEvent(event)
    }
  }
}
