import { useAuth } from '../context/AuthContext'
import LoginModal from '../components/LoginModal'
import { checkout } from '../api/payment'
import { useState } from 'react'

export default function Profile() {
  const { user, loading, refresh } = useAuth()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const upgrade = async () => {
    if (!user || user.id === 'demo-user') {
      setOpen(true)
      return
    }
    setBusy(true)
    setMsg('')
    try {
      const r = await checkout('pro')
      setMsg(r.message)
      await refresh()
    } catch (e: any) {
      setMsg(e.message || '升级失败')
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return <div style={{ padding: 48, textAlign: 'center' }} className="dim">加载中…</div>
  }

  if (!user) {
    return (
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px', textAlign: 'center' }}>
        <div style={{ fontSize: 44, marginBottom: 12 }}>👤</div>
        <h2 style={{ margin: '0 0 8px' }}>个人中心</h2>
        <p className="muted" style={{ marginBottom: 24 }}>登录后查看个人信息与会员权益</p>
        <button className="btn btn-primary" onClick={() => setOpen(true)}>登录</button>
        {open && <LoginModal onClose={() => setOpen(false)} />}
      </div>
    )
  }

  const isPro = user.plan === 'pro'
  const Row = ({ label, value }: { label: string; value: string }) => (
    <div className="spread" style={{ padding: '12px 0', borderBottom: '1px solid var(--border-soft)' }}>
      <span className="dim" style={{ fontSize: 13 }}>{label}</span>
      <span style={{ fontSize: 14 }}>{value}</span>
    </div>
  )

  return (
    <div style={{ maxWidth: 560, margin: '0 auto', padding: '48px 24px' }}>
      <div style={{ textAlign: 'center', marginBottom: 28 }}>
        <div
          style={{
            width: 64, height: 64, borderRadius: '50%', margin: '0 auto 12px',
            background: isPro ? 'var(--accent-grad)' : 'var(--surface-3)',
            display: 'grid', placeItems: 'center', fontSize: 28, fontWeight: 700, color: '#fff',
          }}
        >
          {(user.nickname || 'U').slice(0, 1)}
        </div>
        <h2 style={{ margin: '0 0 4px' }}>{user.nickname}</h2>
        <span
          className="btn btn-sm"
          style={{
            background: isPro ? 'var(--accent-soft)' : 'var(--surface-2)',
            border: `1px solid ${isPro ? 'var(--accent)' : 'var(--border)'}`,
            color: isPro ? 'var(--accent)' : 'var(--text-muted)',
            cursor: 'default',
          }}
        >
          {isPro ? 'PRO 会员' : '免费版'}
        </span>
      </div>

      <div className="panel" style={{ padding: '0 18px' }}>
        <Row label="手机号" value={user.phone || '—'} />
        <Row label="当前套餐" value={isPro ? 'Pro（1080p 无水印）' : 'Free（720p 带水印）'} />
        <Row label="本月已用配额" value={`${user.quota_used} 次`} />
        <Row label="注册时间" value={user.created_at ? user.created_at.slice(0, 10) : '—'} />
      </div>

      {!isPro && (
        <div className="panel" style={{ marginTop: 18, padding: 18, textAlign: 'center' }}>
          <div style={{ fontWeight: 600, marginBottom: 6 }}>升级 Pro 会员</div>
          <p className="dim" style={{ fontSize: 13, margin: '0 0 14px' }}>
            解锁 1080p 无水印导出、全部模板与无限生成（¥39/月，开发演示免费升级）
          </p>
          <button className="btn btn-primary" onClick={upgrade} disabled={busy}>
            {busy ? '处理中…' : '立即升级 Pro'}
          </button>
          {msg && <div className="dim" style={{ fontSize: 12, marginTop: 10 }}>{msg}</div>}
        </div>
      )}
    </div>
  )
}
