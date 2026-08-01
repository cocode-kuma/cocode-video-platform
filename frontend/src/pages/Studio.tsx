import { useLocation } from 'react-router-dom'

// 创作工作室（占位）：后续实现 对话 → 脚本 → HTML 生成 → 预览 → 导出 流程
export default function Studio() {
  const location = useLocation()
  const topic = (location.state as { topic?: string } | null)?.topic ?? ''

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: 24 }}>
      <h2>创作工作室</h2>
      {topic && <p style={{ color: '#666' }}>主题：{topic}</p>}

      <div style={{ display: 'grid', gridTemplateColumns: '320px 1fr', gap: 16, minHeight: 500 }}>
        <aside style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>对话区</h3>
          <p style={{ color: '#999', fontSize: 14 }}>此处将承载对话式创作流程</p>
        </aside>

        <main style={{ border: '1px solid #ddd', borderRadius: 8, padding: 16 }}>
          <h3>预览区</h3>
          <p style={{ color: '#999', fontSize: 14 }}>生成的 HTML 视频将在此实时渲染</p>
        </main>
      </div>
    </div>
  )
}
