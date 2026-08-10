import { Link, Outlet, useLocation } from 'react-router-dom'
import UserChip from './UserChip'

const NAV = [{ to: '/', label: '首页' }, { to: '/studio', label: '创作' }, { to: '/projects', label: '我的视频' }]

export default function Layout() {
  const { pathname } = useLocation()
  const studio = pathname.startsWith('/studio')
  return (
    <div className={`app-frame ${studio ? 'app-frame--studio' : ''}`}>
      <header className="app-header">
        <Link to="/" className="app-brand"><span>KM</span><strong>酷码视频</strong></Link>
        {!studio && <nav>{NAV.map((item) => {
          const active = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to))
          return <Link key={item.to} to={item.to} className={active ? 'is-active' : ''}>{item.label}</Link>
        })}</nav>}
        {studio && <Link className="app-back" to="/projects">所有项目</Link>}
        <div className="app-user"><UserChip /></div>
      </header>
      <main className="app-main"><Outlet /></main>
    </div>
  )
}
