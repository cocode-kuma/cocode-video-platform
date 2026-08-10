import { useCallback, useEffect, useRef, useState } from 'react'
import {
  cancelAgentRun, createAgentRun, getAgentRun, getProjectAgentRuns,
  respondToTool, retryAgentRun, streamAgentEvents,
} from '../api/agent'
import type { AgentEvent, AgentRun, AgentToolCall } from '../api/types'

interface Options {
  projectId?: string
  aspect: string
  theme: string
  template?: string
  context?: string
  onProjectCreated: (projectId: string) => void
  onProjectUpdated: (payload: Record<string, any>) => void
}

const terminal = (status?: string) => ['succeeded', 'failed', 'cancelled'].includes(status || '')

function upsertTool(tools: AgentToolCall[], tool: AgentToolCall) {
  const index = tools.findIndex((item) => item.id === tool.id)
  if (index < 0) return [...tools, tool].sort((a, b) => a.seq - b.seq)
  const next = [...tools]
  next[index] = tool
  return next
}

export function useAgentRun(options: Options) {
  const [runs, setRuns] = useState<AgentRun[]>([])
  const [activeRun, setActiveRun] = useState<AgentRun | null>(null)
  const [events, setEvents] = useState<Record<string, AgentEvent[]>>({})
  const [progress, setProgress] = useState<Record<string, Record<string, any>>>({})
  const [connection, setConnection] = useState<'idle' | 'connecting' | 'live' | 'offline'>('idle')
  const [error, setError] = useState('')
  const abortRef = useRef<AbortController | null>(null)
  const cursorRef = useRef<Record<string, number>>({})
  const generationRef = useRef(0)
  const optionsRef = useRef(options)
  optionsRef.current = options

  const mergeRun = useCallback((run: AgentRun) => {
    setRuns((items) => {
      const index = items.findIndex((item) => item.id === run.id)
      if (index < 0) return [...items, run]
      const next = [...items]
      next[index] = run
      return next
    })
    if (!terminal(run.status)) setActiveRun(run)
    else setActiveRun((current) => current?.id === run.id ? null : current)
  }, [])

  const applyEvent = useCallback((event: AgentEvent) => {
    if (event.type !== 'heartbeat') {
      setEvents((all) => {
        const prior = all[event.run_id] || []
        if (prior.some((item) => item.seq === event.seq)) return all
        return { ...all, [event.run_id]: [...prior, event].sort((a, b) => a.seq - b.seq) }
      })
    }
    if (event.seq > 0) cursorRef.current[event.run_id] = Math.max(cursorRef.current[event.run_id] || 0, event.seq)
    const tool = event.payload.tool_call as AgentToolCall | undefined
    if (tool) {
      setRuns((items) => items.map((run) => run.id === event.run_id ? { ...run, tool_calls: upsertTool(run.tool_calls, tool) } : run))
      setActiveRun((run) => run?.id === event.run_id ? { ...run, tool_calls: upsertTool(run.tool_calls, tool) } : run)
    }
    if (event.type === 'run_started') {
      setRuns((items) => items.map((run) => run.id === event.run_id ? { ...run, status: 'running' } : run))
      setActiveRun((run) => run?.id === event.run_id ? { ...run, status: 'running' } : run)
    } else if (event.type === 'tool_waiting') {
      setRuns((items) => items.map((run) => run.id === event.run_id ? { ...run, status: 'waiting' } : run))
      setActiveRun((run) => run?.id === event.run_id ? { ...run, status: 'waiting' } : run)
    } else if (event.type === 'project_updated') {
      optionsRef.current.onProjectUpdated(event.payload)
    } else if (event.type === 'export_progress') {
      const callId = String(event.payload.tool_call_id || '')
      if (callId) setProgress((all) => ({ ...all, [callId]: event.payload }))
    } else if (event.type === 'run_completed' || event.type === 'run_failed') {
      getAgentRun(event.run_id).then(mergeRun).catch(() => undefined)
    }
  }, [mergeRun])

  const subscribe = useCallback((run: AgentRun) => {
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const generation = ++generationRef.current
    setConnection('connecting')
    void (async () => {
      while (!controller.signal.aborted && generation === generationRef.current) {
        try {
          setConnection('live')
          await streamAgentEvents(run.id, cursorRef.current[run.id] || 0, applyEvent, controller.signal)
          const fresh = await getAgentRun(run.id)
          mergeRun(fresh)
          if (terminal(fresh.status)) {
            setConnection('idle')
            return
          }
        } catch (cause) {
          if (controller.signal.aborted) return
          setConnection('offline')
          setError(cause instanceof Error ? cause.message : String(cause))
        }
        await new Promise((resolve) => window.setTimeout(resolve, 800))
      }
    })()
  }, [applyEvent, mergeRun])

  useEffect(() => {
    abortRef.current?.abort()
    cursorRef.current = {}
    setEvents({})
    setProgress({})
    setActiveRun(null)
    if (!options.projectId) {
      setRuns([])
      return
    }
    let cancelled = false
    getProjectAgentRuns(options.projectId).then((items) => {
      if (cancelled) return
      setRuns(items)
      setEvents(Object.fromEntries(items
        .filter((run) => run.text_events?.length)
        .map((run) => [run.id, run.text_events || []])))
      const active = [...items].reverse().find((run) => !terminal(run.status)) || null
      setActiveRun(active)
      if (active) subscribe(active)
      else setConnection('idle')
    }).catch((cause) => setError(cause instanceof Error ? cause.message : String(cause)))
    return () => {
      cancelled = true
      abortRef.current?.abort()
    }
  }, [options.projectId, subscribe])

  const send = useCallback(async (message: string) => {
    if (activeRun && !terminal(activeRun.status)) throw new Error('当前任务尚未结束')
    setError('')
    const run = await createAgentRun({
      message, projectId: optionsRef.current.projectId,
      clientRequestId: `web-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      aspect: optionsRef.current.aspect, theme: optionsRef.current.theme,
      template: optionsRef.current.template, context: optionsRef.current.context,
    })
    mergeRun(run)
    setActiveRun(run)
    if (!optionsRef.current.projectId && run.project_id) optionsRef.current.onProjectCreated(run.project_id)
    subscribe(run)
    return run
  }, [activeRun, mergeRun, subscribe])

  const respond = useCallback(async (callId: string, action: string, value?: unknown) => {
    const owner = runs.find((run) => run.tool_calls.some((call) => call.id === callId)) || activeRun
    if (!owner) throw new Error('找不到等待中的 Agent 任务，请刷新后重试')
    const run = await respondToTool(owner.id, callId, action, value)
    mergeRun(run)
    setActiveRun(run)
  }, [activeRun, mergeRun, runs])

  const cancel = useCallback(async () => {
    if (!activeRun) return
    const run = await cancelAgentRun(activeRun.id)
    mergeRun(run)
    abortRef.current?.abort()
  }, [activeRun, mergeRun])

  const retry = useCallback(async (runId: string) => {
    const run = await retryAgentRun(runId)
    mergeRun(run)
    setActiveRun(run)
    subscribe(run)
  }, [mergeRun, subscribe])

  return { runs, activeRun, events, progress, connection, error, send, respond, cancel, retry }
}
