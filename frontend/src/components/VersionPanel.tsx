import { useEffect, useState } from 'react'
import { listVersions, restoreVersion, type VersionItem } from '../api/studio'
import type { Project } from '../api/types'

interface Props {
  projectId?: string
  onRestored: (p: Project) => void
}

export default function VersionPanel({ projectId, onRestored }: Props) {
  const [versions, setVersions] = useState<VersionItem[]>([])
  const [loading, setLoading] = useState(false)

  const load = () => {
    if (!projectId) return
    setLoading(true)
    listVersions(projectId)
      .then(setVersions)
      .catch(() => setVersions([]))
      .finally(() => setLoading(false))
  }

  useEffect(load, [projectId]) // eslint-disable-line react-hooks/exhaustive-deps

  const restore = async (vid: string, label: string) => {
    if (!projectId) return
    if (!confirm(`回溯到「${label}」？当前未保存的修改会丢失。`)) return
    try {
      const p = await restoreVersion(projectId, vid)
      onRestored(p)
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="col gap-12">
      <div className="spread">
        <span style={{ fontWeight: 600 }}>📜 历史版本</span>
        <button className="btn btn-ghost btn-sm" onClick={load} disabled={loading || !projectId}>
          刷新
        </button>
      </div>
      <div className="dim" style={{ fontSize: 12 }}>每次生成/修改自动留档，可回溯任意版本。</div>
      {loading && <div className="dim" style={{ fontSize: 12 }}>加载中…</div>}
      {!loading && versions.length === 0 && <div className="dim" style={{ fontSize: 12 }}>暂无历史版本</div>}
      <div className="col gap-8">
        {versions.map((v) => (
          <div
            key={v.id}
            className="panel"
            style={{ padding: 10, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {v.label}
              </div>
              <div className="dim" style={{ fontSize: 11 }}>{new Date(v.created_at).toLocaleString('zh-CN')}</div>
            </div>
            <button className="btn btn-sm" onClick={() => restore(v.id, v.label)}>
              回溯
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}
