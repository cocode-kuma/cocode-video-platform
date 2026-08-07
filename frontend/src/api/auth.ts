// 认证 API 客户端

import { authHeaders, TOKEN_KEY } from '../lib/auth'

const BASE = '/api'

export interface KmUser {
  id: string
  phone: string
  nickname: string
  avatar: string
  plan: string
  quota_used: number
  created_at: string | null
}

async function jfetch(path: string, init?: RequestInit): Promise<any> {
  const headers = { ...(init?.headers as Record<string, string> | undefined), ...authHeaders() }
  const r = await fetch(`${BASE}${path}`, { ...init, headers })
  if (!r.ok) {
    const detail = (await r.json().catch(() => ({}))).detail || `HTTP ${r.status}`
    throw new Error(detail)
  }
  return r.json()
}

export const sendOtp = (phone: string) =>
  jfetch(`/auth/otp/send?phone=${encodeURIComponent(phone)}`, { method: 'POST' })

export const loginOtp = (phone: string, code: string) =>
  jfetch(`/auth/otp/login?phone=${encodeURIComponent(phone)}&code=${encodeURIComponent(code)}`, { method: 'POST' })

export const getMe = () => jfetch(`/auth/me`)

export const wechatQrcode = () => jfetch(`/auth/wechat/qrcode`)

export const saveToken = (token: string) => localStorage.setItem(TOKEN_KEY, token)
export const clearToken = () => localStorage.removeItem(TOKEN_KEY)
