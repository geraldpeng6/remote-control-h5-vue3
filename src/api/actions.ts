import http from './http'

export const postAction = (payload: { id: number; action: 'cancel_all'|'close_pos'|'set_leverage'; symbol?: string; leverage?: number }) =>
  http.post('/illya/actions/', payload)

export const fetchMarketReport = (params?: Record<string, any>, opts?: { retry?: number; delay?: number }) =>
  http.get('/utils/market-report', params ? { params } : undefined, { retry: opts?.retry ?? 2, delay: opts?.delay ?? 800 })

export const fetchOverview = () => http.get('/illya/overview/')


