export default function Profile() {
  return (
    <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px 24px', textAlign: 'center' }}>
      <div style={{ fontSize: 44, marginBottom: 12 }}>👤</div>
      <h2 style={{ margin: '0 0 8px' }}>个人中心</h2>
      <p className="muted">用户系统将于 V1.0 上线</p>
      <p className="dim" style={{ fontSize: 13, marginTop: 24 }}>
        当前为 MVP 版本，所有创作直接保存到本地。
      </p>
    </div>
  )
}
