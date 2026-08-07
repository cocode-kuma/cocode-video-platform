import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { clearToken, getMe, loginOtp, saveToken, sendOtp, type KmUser } from '../api/auth'
import { getToken } from '../lib/auth'

interface AuthState {
  user: KmUser | null
  loading: boolean
  login: (phone: string, code: string) => Promise<void>
  sendCode: (phone: string) => Promise<string>
  logout: () => void
  refresh: () => Promise<void>
}

const Ctx = createContext<AuthState>(null!)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<KmUser | null>(null)
  const [loading, setLoading] = useState(true)

  const loadMe = () =>
    getMe()
      .then((u) => setUser(u))
      .catch(() => clearToken())
      .finally(() => setLoading(false))

  useEffect(() => {
    const token = getToken()
    if (!token) {
      setLoading(false)
      return
    }
    loadMe()
  }, [])

  const login = async (phone: string, code: string) => {
    const r = await loginOtp(phone, code)
    saveToken(r.token)
    setUser(r.user)
  }

  const sendCode = async (phone: string) => {
    const r = await sendOtp(phone)
    return r.code as string
  }

  const logout = () => {
    clearToken()
    setUser(null)
  }

  const refresh = async () => {
    if (getToken()) await loadMe()
  }

  return <Ctx.Provider value={{ user, loading, login, sendCode, logout, refresh }}>{children}</Ctx.Provider>
}
