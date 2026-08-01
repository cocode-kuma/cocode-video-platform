import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getHealth, type HealthResponse } from '../api/health'

// MVP 首页：渐进式呈现，只有一个输入框
export default function Home() {
  const navigate = useNavigate()
  const [topic, setTopic] = useState('')
  const [health, setHealth] = useState<HealthResponse | null>(null)

  const checkHealth = async () => {
    try {
      setHealth(await getHealth())
    } catch {
      setHealth(null)
    }
  }

  const startCreation = () => {
    if (topic.trim()) {
      navigate('/studio', { state: { topic } })
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: '80px auto', padding: '0 24px', textAlign: 'center' }}>
      <h1>酷码视频工作室</h1>
      <p style={{ color: '#666' }}>你只需要说，剩下的事交给酷码</p>

      <input
        value={topic}
        onChange={(e) => setTopic(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && startCreation()}
        placeholder="你想做什么视频？例如：帮我做一个 30 秒的咖啡店介绍视频"
        style={{ width: '100%', padding: 14, fontSize: 16, borderRadius: 8, border: '1px solid #ccc' }}
      />

      <button
        onClick={startCreation}
        disabled={!topic.trim()}
        style={{ marginTop: 16, padding: '12px 32px', fontSize: 16, borderRadius: 8, cursor: 'pointer' }}
      >
        开始创作
      </button>

      <div style={{ marginTop: 40 }}>
        <button onClick={checkHealth} style={{ cursor: 'pointer' }}>
          {health ? `后端已连接 (${health.status} v${health.version})` : '检查后端连接'}
        </button>
      </div>
    </div>
  )
}
