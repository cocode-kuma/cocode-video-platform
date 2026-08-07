// 读取本地 token，供 API 客户端注入 Authorization 头

export const TOKEN_KEY = 'km_token'

export const getToken = (): string | null => localStorage.getItem(TOKEN_KEY)

export const authHeaders = (): Record<string, string> => {
  const t = getToken()
  return t ? { Authorization: `Bearer ${t}` } : {}
}
