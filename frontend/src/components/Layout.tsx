import { Link, Outlet, useLocation } from 'react-router-dom'
import UserChip from './UserChip'

const NAV = [
  { to: '/', label: '首页' },
  { to: '/studio', label: '创作' },
  { to: '/projects', label: '我的视频' },
]

export default function Layout() {
  const { pathname } = useLocation()
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 28,
          padding: '14px 28px',
          borderBottom: '1px solid var(--border-soft)',
          background: 'rgba(14,16,22,0.7)',
          backdropFilter: 'blur(12px)',
          position: 'sticky',
          top: 0,
          zIndex: 100,
        }}
      >
        <Link to="/" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span
            style={{
              width: 30,
              height: 30,
              borderRadius: 8,
              background: 'var(--accent-grad)',
              display: 'grid',
              placeItems: 'center',
              fontSize: 16,
              fontWeight: 800,
              color: '#fff',
            }}
          >
            酷
          </span>
          <strong style={{ fontSize: 16 }}>酷码视频工作室</strong>
        </Link>
        <nav style={{ display: 'flex', gap: 4 }}>
          {NAV.map((n) => {
            const active = pathname === n.to || (n.to !== '/' && pathname.startsWith(n.to))
            return (
              <Link
                key={n.to}
                to={n.to}
                className="btn btn-sm"
                style={{
                  background: active ? 'var(--accent-soft)' : 'transparent',
                  color: active ? 'var(--text)' : 'var(--text-muted)',
                  border: 'none',
                }}
              >
                {n.label}
              </Link>
            )
          })}
        </nav>
        <div style={{ marginLeft: 'auto' }}>
          <UserChip />
        </div>
      </header>
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Outlet />
      </main>
    </div>
  )
}
