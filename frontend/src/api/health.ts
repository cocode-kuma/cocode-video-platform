import { api } from './client'

export interface HealthResponse {
  status: string
  version: string
}

export const getHealth = () => api.get<HealthResponse>('/health')
