// 支付/会员 API（mock）

import { authHeaders } from '../lib/auth'
import type { KmUser } from './auth'

const BASE = '/api'

export interface Plan {
  id: string
  name: string
  price: number
  quota: number
  features: string[]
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

export const getPlans = () => jfetch(`/payment/plans`)

export const checkout = (plan: string = 'pro') =>
  jfetch(`/payment/checkout`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan }),
  }) as Promise<{ ok: boolean; order_id: string; plan: string; message: string; user: KmUser }>
