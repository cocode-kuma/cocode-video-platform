import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AgentEvent, AgentRun, AgentToolCall, ChatMessage } from '../../api/types'
import AgentThread from './AgentThread'

const run: AgentRun = {
  id: 'run-1',
  project_id: 'project-1',
  user_id: 'user-1',
  status: 'succeeded',
  input_message: 'Create a video',
  error: '',
  context: { messages: [{ role: 'assistant', content: 'Done' }] },
  tool_calls: [],
  created_at: '2026-08-10T00:00:00Z',
  updated_at: '2026-08-10T00:00:00Z',
}

const waitingAskUser: AgentToolCall = {
  id: 'ask-user-1', run_id: run.id, seq: 1, name: 'askUser', status: 'waiting',
  args: { question: '目标观众是谁？' },
  result: { question: '目标观众是谁？', options: ['年轻人', '企业用户'] },
  response: {}, error: '',
  created_at: '2026-08-10T00:00:00Z', updated_at: '2026-08-10T00:00:00Z',
}

const originalScrollIntoView = Element.prototype.scrollIntoView
const originalScrollTo = HTMLElement.prototype.scrollTo

function event(seq: number, type: AgentEvent['type'], payload: Record<string, unknown>): AgentEvent {
  return { run_id: run.id, seq, type, payload, timestamp: '2026-08-10T00:00:00Z' }
}

function props(overrides: Partial<Parameters<typeof AgentThread>[0]> = {}) {
  return {
    runs: [run], events: {}, progress: {},
    onRespond: () => undefined, onRetry: () => undefined,
    ...overrides,
  }
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: originalScrollIntoView })
  Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: originalScrollTo })
})

describe('AgentThread', () => {
  it('does not expose an async scroll result as an effect cleanup function', () => {
    const scrollIntoView = vi.fn(() => Promise.resolve())
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)

    const view = render(<AgentThread {...props()} />)

    expect(scrollIntoView).toHaveBeenCalledOnce()
    expect(() => view.unmount()).not.toThrow()
    expect(consoleError).not.toHaveBeenCalled()
  })

  it('does not jump to the bottom when export progress changes', () => {
    const scrollIntoView = vi.fn()
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    const view = render(<AgentThread {...props()} />)
    const initialCalls = scrollIntoView.mock.calls.length
    const progressEvent = event(1, 'export_progress', { tool_call_id: 'export-1', percent: 25 })

    view.rerender(<AgentThread {...props({ events: { [run.id]: [progressEvent] }, progress: { 'export-1': { percent: 25 } } })} />)

    expect(scrollIntoView).toHaveBeenCalledTimes(initialCalls)
  })

  it('preserves the reading position after the user scrolls upward', () => {
    const scrollIntoView = vi.fn()
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrollIntoView })
    const view = render(<AgentThread {...props()} />)
    const thread = view.container.querySelector('.agent-thread') as HTMLDivElement
    Object.defineProperties(thread, {
      scrollHeight: { configurable: true, value: 1200 },
      clientHeight: { configurable: true, value: 400 },
      scrollTop: { configurable: true, writable: true, value: 100 },
    })
    fireEvent.scroll(thread)
    const initialCalls = scrollIntoView.mock.calls.length

    view.rerender(<AgentThread {...props({ events: { [run.id]: [event(2, 'text_delta', { content: 'new text' })] } })} />)

    expect(scrollIntoView).toHaveBeenCalledTimes(initialCalls)
  })

  it('offers working top and bottom jump buttons', () => {
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
    const scrollTo = vi.fn()
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', { configurable: true, value: scrollTo })
    const view = render(<AgentThread {...props()} />)
    const thread = view.container.querySelector('.agent-thread') as HTMLDivElement
    Object.defineProperty(thread, 'scrollHeight', { configurable: true, value: 1400 })

    fireEvent.click(screen.getByRole('button', { name: '回到对话顶部' }))
    fireEvent.click(screen.getByRole('button', { name: '回到对话底部' }))

    expect(scrollTo).toHaveBeenNthCalledWith(1, { top: 0, behavior: 'smooth' })
    expect(scrollTo).toHaveBeenNthCalledWith(2, { top: 1400, behavior: 'smooth' })
  })

  it('renders legacy Markdown with highlighted code and LaTeX', () => {
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
    const legacyMessages: ChatMessage[] = [{
      id: 'legacy-1', role: 'assistant', kind: 'text',
      content: '## 示例\n\n```ts\nconst value: number = 1\n```\n\n公式 $E=mc^2$',
    }]

    const view = render(<AgentThread {...props({ runs: [], legacyMessages })} />)

    expect(screen.getByRole('heading', { name: '示例' })).not.toBeNull()
    expect(view.container.querySelector('code.hljs')).not.toBeNull()
    expect(view.container.querySelector('.katex')).not.toBeNull()
  })

  it('recovers an honest summary for projects whose old version saved no messages', () => {
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
    render(<AgentThread {...props({
      runs: [], legacyMessages: [],
      legacyProject: { title: '旧视频', topic: '制作一个咖啡店介绍视频' },
    })} />)

    expect(screen.getByText('制作一个咖啡店介绍视频')).not.toBeNull()
    expect(screen.getByText(/旧版本没有保存逐条对话/)).not.toBeNull()
  })

  it('combines consecutive stream deltas into one Markdown message', () => {
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
    const running = { ...run, status: 'running' as const, context: { messages: [] } }
    render(<AgentThread {...props({
      runs: [running],
      events: { [run.id]: [
        event(1, 'text_delta', { content: '**流', message_id: 'message-1' }),
        event(2, 'text_delta', { content: '式输出**', message_id: 'message-1' }),
      ] },
    })} />)

    expect(screen.getByText('流式输出').tagName).toBe('STRONG')
  })

  it('keeps a waiting askUser actionable while the run status event is catching up', () => {
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
    const queuedRun = { ...run, status: 'queued' as const, tool_calls: [waitingAskUser] }
    render(<AgentThread {...props({ runs: [queuedRun] })} />)

    fireEvent.change(screen.getByPlaceholderText('输入你的回答…'), { target: { value: '年轻用户' } })

    expect((screen.getByRole('button', { name: '继续' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('shows an askUser submission error and allows retrying', async () => {
    Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: vi.fn() })
    const waitingRun = { ...run, status: 'waiting' as const, tool_calls: [waitingAskUser] }
    render(<AgentThread {...props({
      runs: [waitingRun],
      onRespond: async () => { throw new Error('状态刚刚变化，请重试') },
    })} />)
    fireEvent.change(screen.getByPlaceholderText('输入你的回答…'), { target: { value: '年轻用户' } })

    fireEvent.click(screen.getByRole('button', { name: '继续' }))

    expect(await screen.findByRole('alert')).not.toBeNull()
    expect((screen.getByRole('button', { name: '继续' }) as HTMLButtonElement).disabled).toBe(false)
  })
})
