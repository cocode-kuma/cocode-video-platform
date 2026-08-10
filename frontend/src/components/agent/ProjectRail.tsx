import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { listProjects } from '../../api/studio'
import type { Project } from '../../api/types'
import type { Page } from '../../remotion/schema/types'
import AgentIcon from './AgentIcon'

interface Props {
  projectId?: string
  title: string
  pages: Page[]
  currentPage: number
  collapsed: boolean
  onToggle: () => void
  onGotoPage: (page: number) => void
  onOpenHistory: () => void
}

export default function ProjectRail({ projectId, title, pages, currentPage, collapsed, onToggle, onGotoPage, onOpenHistory }: Props) {
  const navigate = useNavigate()
  const [projects, setProjects] = useState<Project[]>([])
  useEffect(() => { listProjects().then(setProjects).catch(() => setProjects([])) }, [projectId])

  return (
    <aside className={`project-rail ${collapsed ? 'is-collapsed' : ''}`}>
      <div className="project-rail__top"><button onClick={onToggle} title={collapsed ? '展开项目栏' : '收起项目栏'}><AgentIcon name="panel" size={17} /></button>{!collapsed && <strong>项目</strong>}</div>
      {!collapsed && <>
        <button className="project-new" onClick={() => navigate('/studio')}><span>＋</span>新建视频</button>
        <div className="project-section"><label>最近项目</label>{projects.slice(0, 6).map((project) => <button key={project.id} className={project.id === projectId ? 'is-active' : ''} onClick={() => navigate(`/studio/${project.id}`)}><span>{project.title || '未命名视频'}</span><small>{project.document?.pages?.length || 0} 页</small></button>)}</div>
        {projectId && <div className="project-section project-outline"><label>当前视频 · {title || '未命名'}</label>{pages.map((page) => <button key={page.id} className={page.index === currentPage ? 'is-active' : ''} onClick={() => onGotoPage(page.index)}><i>{page.index}</i><span>{page.subtitle || page.narration || `第 ${page.index} 页`}</span></button>)}</div>}
        {projectId && <button className="project-history" onClick={onOpenHistory}><AgentIcon name="history" size={16} />版本历史</button>}
      </>}
    </aside>
  )
}
