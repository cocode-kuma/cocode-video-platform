import { Link, Outlet } from 'react-router-dom'

export default function Layout() {
  return (
    <div>
      <nav style={{ display: 'flex', gap: 24, padding: '16px 24px', borderBottom: '1px solid #eee' }}>
        <Link to="/">酷码视频工作室</Link>
        <Link to="/studio">创作</Link>
        <Link to="/projects">我的视频</Link>
        <Link to="/profile">个人中心</Link>
      </nav>
      <Outlet />
    </div>
  )
}
