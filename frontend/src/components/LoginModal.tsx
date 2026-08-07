import { useState } from 'react'
import { useAuth } from '../context/AuthContext'

interface Props {
  onClose: () => void
}

export default function LoginModal({ onClose }: Props) {
  const { login, sendCode } = useAuth()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')
  const [hint, setHint] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const onSend = async () => {
    setErr('')
    if (phone.trim().length < 6) {
      setErr('请输入有效手机号')
      return
    }
    setBusy(true)
    try {
      const c = await sendCode(phone.trim())
      setHint(`验证码已发送（开发模式：${c}）`)
      setCode(c)
    } catch (e: any) {
      setErr(e.message || '发送失败')
    } finally {
      setBusy(false)
    }
  }

  const onLogin = async () => {
    setErr('')
    setBusy(true)
    try {
      await login(phone.trim(), code.trim())
      onClose()
    } catch (e: any) {
      setErr(e.message || '登录失败')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 1000,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="panel"
        style={{ width: 360, padding: 24, textAlign: 'center' }}
      >
        <div style={{ fontSize: 32, marginBottom: 8 }}>📱</div>
        <h3 style={{ margin: '0 0 4px' }}>登录酷码</h3>
        <p className="dim" style={{ fontSize: 12, margin: '0 0 18px' }}>手机号验证码登录（开发演示）</p>

        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="手机号"
          className="input"
          style={{ width: '100%', marginBottom: 10, textAlign: 'left' }}
        />
        <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="验证码"
            className="input"
            style={{ flex: 1, textAlign: 'left' }}
          />
          <button className="btn btn-sm" onClick={onSend} disabled={busy}>
            发送验证码
          </button>
        </div>
        {hint && <div className="dim" style={{ fontSize: 12, marginBottom: 8 }}>{hint}</div>}
        {err && <div style={{ color: '#f87171', fontSize: 12, marginBottom: 8 }}>{err}</div>}

        <button className="btn btn-primary" style={{ width: '100%' }} onClick={onLogin} disabled={busy}>
          {busy ? '登录中…' : '登录'}
        </button>

        <div style={{ borderTop: '1px solid var(--border-soft)', margin: '18px 0 12px' }} />
        <button className="btn btn-ghost" style={{ width: '100%', opacity: 0.6 }} disabled>
          微信扫码（即将上线）
        </button>
        <button className="btn btn-ghost" style={{ width: '100%', marginTop: 6 }} onClick={onClose}>
          稍后再说
        </button>
      </div>
    </div>
  )
}
