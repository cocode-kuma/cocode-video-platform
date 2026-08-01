import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { deleteProject, listProjects } from '../api/studio'
import type { Project } from '../api/types'

export default function Projects() {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)

  const load = async () => {
    setLoading(true)
    try {
      setProjects(await listProjects())
    } catch {
      setProjects([])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const remove = async (id: string, title: string) => {
    if (!confirm(`删除「${title}」？此操作不可恢复。`)) return
    await deleteProject(id)
    load()
  }

  return (
    <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 24px' }}>
      <div className="spread" style={{ marginBottom: 24 }}>
        <h2 style={{ margin: 0, fontSize: 22 }}>我的视频</h2>
        <button className="btn btn-primary" onClick={() => navigate('/studio')}>
          + 新建视频
        </button>
      </div>

      {loading ? (
        <div className="dim" style={{ textAlign: 'center', padding: 60 }}>
          <div className="spinner" style={{ margin: '0 auto 12px' }} />
          加载中…
        </div>
      ) : projects.length === 0 ? (
        <div className="panel panel-pad" style={{ textAlign: 'center', padding: 60 }}>
          <div style={{ fontSize: 40, marginBottom: 12 }}>🎬</div>
          <p className="muted" style={{ marginBottom: 16 }}>
            还没有作品，去创作第一个视频吧
          </p>
          <button className="btn btn-primary" onClick={() => navigate('/studio')}>
            开始创作
          </button>
        </div>
      ) : (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
            gap: 16,
          }}
        >
          {projects.map((p) => {
            const pages = (p.script as { pages?: { title: string }[] })?.pages
            return (
              <div
                key={p.id}
                className="panel km-fade"
                style={{ overflow: 'hidden', cursor: 'pointer', transition: 'transform .15s, border-color .15s' }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.transform = 'translateY(-2px)'
                  e.currentTarget.style.borderColor = 'var(--accent)'
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = ''
                  e.currentTarget.style.borderColor = 'var(--border)'
                }}
                onClick={() => navigate(`/studio`, { state: { projectId: p.id } })}
              >
                <div
                  style={{
                    height: 140,
                    background: 'var(--accent-grad)',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 36,
                    position: 'relative',
                  }}
                >
                  {p.html ? '🎞️' : '📝'}
                  {p.has_tts && (
                    <span
                      style={{
                        position: 'absolute',
                        top: 8,
                        right: 8,
                        background: 'rgba(0,0,0,0.5)',
                        borderRadius: 6,
                        padding: '2px 8px',
                        fontSize: 11,
                      }}
                    >
                      🔊 已配音
                    </span>
                  )}
                </div>
                <div style={{ padding: 14 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {p.title}
                  </div>
                  <div className="dim" style={{ fontSize: 12, marginBottom: 8 }}>
                    {pages ? `${pages.length} 页 · ` : ''}
                    {new Date(p.updated_at).toLocaleString('zh-CN')}
                  </div>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button className="btn btn-ghost btn-sm" style={{ flex: 1 }} onClick={(e) => {
                      e.stopPropagation()
                      navigate('/studio', { state: { projectId: p.id } })
                    }}>
                      编辑
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      onClick={(e) => {
                        e.stopPropagation()
                        remove(p.id, p.title)
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
