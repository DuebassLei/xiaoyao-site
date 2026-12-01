import React from 'react'

export function AdminLogo() {
  return (
    <div style={{ alignItems: 'center', display: 'flex', gap: 10 }}>
      <img src="/logo.png" alt="小钥的小站" style={{ borderRadius: 8, height: 32, width: 32 }} />
      <span style={{ fontSize: 18, fontWeight: 800 }}>小钥的小站</span>
    </div>
  )
}
