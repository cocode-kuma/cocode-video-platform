import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import LoginModal from './LoginModal'

export default function UserChip() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)

  if (!user) {
    return (
      <>
        <button className="btn btn-sm btn-primary" onClick={() => setOpen(true)}>
          登录
        </button>
        {open && <LoginModal onClose={() => setOpen(false)} />}
      </>
    )
  }

  const isPro = user.plan === 'pro'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
      <Link
        to="/profile"
        className="btn btn-sm"
        style={{ background: 'var(--surface-2)', border: '1px solid var(--border)', color: 'var(--text)' }}
        title={user.phone || '体验用户'}
      >
        <span
          style={{
            display: 'inline-grid', placeItems: 'center', width: 20, height: 20, borderRadius: '50%',
            background: isPro ? 'var(--accent-grad)' : 'var(--surface-3)', fontSize: 11, marginRight: 6,
          }}
        >
          {(user.nickname || 'U').slice(0, 1)}
        </span>
        {user.nickname}
        {isPro && <span style={{ marginLeft: 6, fontSize: 10, color: 'var(--accent)' }}>PRO</span>}
      </Link>
      <button className="btn btn-sm btn-ghost" onClick={logout} title="退出登录">
        退出
      </button>
    </div>
  )
}
